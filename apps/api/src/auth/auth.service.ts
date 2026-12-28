import { Injectable, UnauthorizedException } from "@nestjs/common";
import { randomBytes, createHash } from "node:crypto";
import type { Response, Request } from "express";
import type { PrismaRepositories } from "@repo/database";
import type { Session } from "@repo/domain";
import { CredentialVerifier } from "./credential-verifier";
import { FailedLoginProtection } from "./failed-login-protection";
import { SESSION_COOKIE_NAME } from "./session-cookie";
import type { AuthPrincipal } from "./auth-principal";
import type { SessionPolicy } from "./session-policy";

export interface LoginResult {
  principal: AuthPrincipal;
  sessionToken: string;
}

@Injectable()
export class AuthenticationService {
  private readonly failedLogins: FailedLoginProtection;
  private readonly sessionPolicy: SessionPolicy;

  constructor(
    private readonly repositories: PrismaRepositories,
    private readonly credentialVerifier: CredentialVerifier,
  ) {
    this.failedLogins = new FailedLoginProtection(
      positiveInteger(process.env.AUTH_FAILED_LOGIN_THRESHOLD),
      positiveInteger(process.env.AUTH_LOCKOUT_DURATION_MS),
    );
    this.sessionPolicy = {
      idleTimeoutMs: positiveInteger(process.env.SESSION_IDLE_TIMEOUT_MS),
      absoluteLifetimeMs: positiveInteger(process.env.SESSION_ABSOLUTE_LIFETIME_MS),
    };
  }

  async login(accountId: string, password: string, correlationId: string): Promise<LoginResult> {
    if (this.failedLogins.isLocked(accountId)) {
      await this.audit("AUTH_LOGIN_FAILURE", "FAILURE", undefined, accountId, correlationId, "Temporary protective control active");
      throw new UnauthorizedException("Authentication failed");
    }

    const user = await this.repositories.users.findById(accountId);
    if (!user || user.accountStatus !== "ACTIVE") {
      await this.credentialVerifier.verify(accountId, password);
      this.failedLogins.recordFailure(accountId);
      await this.audit("AUTH_LOGIN_FAILURE", "FAILURE", undefined, undefined, correlationId, "Invalid credentials");
      throw new UnauthorizedException("Authentication failed");
    }

    const valid = await this.credentialVerifier.verify(accountId, password);
    if (!valid) {
      this.failedLogins.recordFailure(accountId);
      await this.audit("AUTH_LOGIN_FAILURE", "FAILURE", user.id, user.id, correlationId, "Invalid credentials");
      throw new UnauthorizedException("Authentication failed");
    }

    this.failedLogins.clear(accountId);
    const priorSession = await this.repositories.sessions.findActiveByUser(user.id);
    const sessionToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(sessionToken).digest("hex");
    const session = await this.repositories.sessions.replaceActiveSession(user.id, {
      tokenHash,
      status: "ACTIVE",
    });

    await this.audit("AUTH_LOGIN_SUCCESS", "SUCCESS", user.id, user.id, correlationId);
    await this.audit("SESSION_CREATED", "SUCCESS", user.id, session.id, correlationId);
    if (priorSession) {
      await this.audit("SESSION_REPLACED", "SUCCESS", user.id, priorSession.id, correlationId);
    }

    return {
      sessionToken,
      principal: {
        userId: user.id,
        role: user.role,
        displayName: user.displayName,
        judgeNumber: user.judgeNumber,
        sessionId: session.id,
      },
    };
  }

  setSessionCookie(response: Response, sessionToken: string): void {
    response.cookie(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
  }

  clearSessionCookie(response: Response): void {
    response.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
  }

  async validateRequest(request: Request, correlationId: string): Promise<AuthPrincipal> {
    const cookieHeader = request.headers.cookie;
    const match = cookieHeader?.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
    if (!match) {
      throw new UnauthorizedException("Authentication required");
    }
    let rawToken: string;
    try {
      rawToken = decodeURIComponent(match.slice(match.indexOf("=") + 1));
    } catch {
      throw new UnauthorizedException("Authentication required");
    }
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const session = await this.repositories.sessions.findByTokenHash(tokenHash);
    if (!session || session.status !== "ACTIVE") {
      await this.audit("AUTH_SESSION_REJECTED", "FAILURE", undefined, session?.id, correlationId, session?.status ?? "Session not found");
      throw new UnauthorizedException("Authentication required");
    }

    const user = await this.repositories.users.findById(session.userId);
    if (!user || user.accountStatus !== "ACTIVE") {
      await this.invalidateSession(session, "REVOKED", "Account inactive");
      await this.audit("AUTH_SESSION_REJECTED", "FAILURE", user?.id, session.id, correlationId, "Account inactive");
      throw new UnauthorizedException("Authentication required");
    }

    if (this.isExpired(session)) {
      await this.invalidateSession(session, "EXPIRED", "Configured session lifetime exceeded");
      await this.audit("SESSION_EXPIRED", "SUCCESS", user.id, session.id, correlationId);
      throw new UnauthorizedException("Authentication required");
    }

    await this.repositories.sessions.save({
      id: session.id,
      userId: session.userId,
      tokenHash: session.tokenHash,
      status: "ACTIVE",
      lastActivityAt: new Date(),
      invalidationAt: undefined,
      invalidationReason: undefined,
    });

    return {
      userId: user.id,
      role: user.role,
      displayName: user.displayName,
      judgeNumber: user.judgeNumber,
      sessionId: session.id,
    };
  }

  async logout(principal: AuthPrincipal, correlationId: string): Promise<void> {
    const session = await this.repositories.sessions.findById(principal.sessionId);
    if (session?.status === "ACTIVE") {
      await this.invalidateSession(session, "LOGGED_OUT", "Explicit logout");
    }
    await this.audit("AUTH_LOGOUT", "SUCCESS", principal.userId, principal.sessionId, correlationId);
  }

  private isExpired(session: Session): boolean {
    const now = Date.now();
    if (this.sessionPolicy.absoluteLifetimeMs) {
      if (now - session.createdAt.getTime() >= this.sessionPolicy.absoluteLifetimeMs) {
        return true;
      }
    }
    if (this.sessionPolicy.idleTimeoutMs) {
      if (now - session.lastActivityAt.getTime() >= this.sessionPolicy.idleTimeoutMs) {
        return true;
      }
    }
    return false;
  }

  private async invalidateSession(
    session: Session,
    status: "REVOKED" | "LOGGED_OUT" | "EXPIRED",
    reason: string,
  ): Promise<void> {
    await this.repositories.sessions.save({
      id: session.id,
      userId: session.userId,
      tokenHash: session.tokenHash,
      status,
      lastActivityAt: session.lastActivityAt,
      invalidationAt: new Date(),
      invalidationReason: reason,
    });
  }

  private async audit(
    eventType: string,
    outcome: string,
    actorId: string | undefined,
    targetId: string | undefined,
    correlationId: string,
    reason?: string,
  ): Promise<void> {
    await this.repositories.auditEvents.append({
      actorId,
      eventType,
      outcome,
      targetType: "Authentication",
      targetId,
      reason,
      correlationId,
    });
  }
}

function positiveInteger(value: string | number | undefined): number | undefined {
  const parsed = typeof value === "number" ? value : value ? Number(value) : undefined;
  return parsed && Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}
