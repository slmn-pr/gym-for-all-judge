import { Inject, Injectable, UnauthorizedException } from "@nestjs/common";
import { randomBytes, createHash } from "node:crypto";
import type { Response, Request } from "express";
import { PrismaRepositories } from "@repo/database";
import type { Session } from "@repo/domain";
import { CredentialVerifier } from "./credential-verifier";
import { FailedLoginProtection } from "./failed-login-protection";
import { SESSION_COOKIE_NAME } from "./session-cookie";
import type { AuthPrincipal } from "./auth-principal";
import type { SessionPolicy } from "./session-policy";
import { readSessionCookie } from "./session-cookie";
import { normalizeUsername } from "./credential-verifier";

export interface LoginResult {
  principal: AuthPrincipal;
  sessionToken: string;
}

@Injectable()
export class AuthenticationService {
  private readonly failedLogins: FailedLoginProtection;
  private readonly sessionPolicy: SessionPolicy;

  constructor(
    @Inject(PrismaRepositories) private readonly repositories: PrismaRepositories,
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

  async login(username: string, password: string, correlationId: string): Promise<LoginResult> {
    const normalizedUsername = normalizeUsername(username);
    if (this.failedLogins.isLocked(normalizedUsername)) {
      await this.audit("AUTH_LOGIN_FAILURE", "FAILURE", undefined, normalizedUsername, correlationId, "Temporary protective control active");
      throw new UnauthorizedException("Authentication failed");
    }

    const user = await this.repositories.users.findByUsername(normalizedUsername);
    if (!user || user.accountStatus !== "ACTIVE") {
      await this.credentialVerifier.verify(normalizedUsername, password);
      this.failedLogins.recordFailure(normalizedUsername);
      await this.audit("AUTH_LOGIN_FAILURE", "FAILURE", undefined, undefined, correlationId, "Invalid credentials");
      throw new UnauthorizedException("Authentication failed");
    }

    const valid = await this.credentialVerifier.verify(normalizedUsername, password, user.id);
    if (!valid) {
      this.failedLogins.recordFailure(normalizedUsername);
      await this.audit("AUTH_LOGIN_FAILURE", "FAILURE", user.id, user.id, correlationId, "Invalid credentials");
      throw new UnauthorizedException("Authentication failed");
    }

    this.failedLogins.clear(normalizedUsername);
    const priorSession = await this.repositories.sessions.findActiveByUser(user.id);
    const sessionToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(sessionToken).digest("hex");
    let session: Session;
    try {
      session = await this.repositories.sessions.replaceActiveSession(user.id, {
        tokenHash,
        status: "ACTIVE",
      });
    } catch {
      await this.audit("AUTH_LOGIN_FAILURE", "FAILURE", user.id, user.id, correlationId, "Session creation failed");
      throw new UnauthorizedException("Authentication failed");
    }

    await this.audit("AUTH_LOGIN_SUCCESS", "SUCCESS", user.id, user.id, correlationId);
    await this.audit("SESSION_CREATED", "SUCCESS", user.id, session.id, correlationId);
    if (priorSession) {
      await this.audit("SESSION_REPLACED", "SUCCESS", user.id, priorSession.id, correlationId);
    }

    return {
      sessionToken,
      principal: {
        userId: user.id,
        username: user.username,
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
    const rawToken = readSessionCookie(request);
    if (!rawToken) {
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
      await this.repositories.sessions.invalidateIfActive(
        session.id,
        "REVOKED",
        "Account inactive",
        new Date(),
      );
      await this.audit("AUTH_SESSION_REJECTED", "FAILURE", user?.id, session.id, correlationId, "Account inactive");
      throw new UnauthorizedException("Authentication required");
    }

    if (this.isExpired(session)) {
      await this.repositories.sessions.invalidateIfActive(
        session.id,
        "EXPIRED",
        "Configured session lifetime exceeded",
        new Date(),
      );
      await this.audit("SESSION_EXPIRED", "SUCCESS", user.id, session.id, correlationId);
      throw new UnauthorizedException("Authentication required");
    }

    const touched = await this.repositories.sessions.touchIfActive(session.id, new Date());
    if (!touched) {
      await this.audit("AUTH_SESSION_REJECTED", "FAILURE", user.id, session.id, correlationId, "Session invalidated concurrently");
      throw new UnauthorizedException("Authentication required");
    }

    return {
      userId: user.id,
      username: user.username,
      role: user.role,
      displayName: user.displayName,
      judgeNumber: user.judgeNumber,
      sessionId: session.id,
    };
  }

  async logout(principal: AuthPrincipal, correlationId: string): Promise<void> {
    await this.repositories.sessions.invalidateIfActive(
      principal.sessionId,
      "LOGGED_OUT",
      "Explicit logout",
      new Date(),
    );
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
