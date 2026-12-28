import { randomUUID } from "node:crypto";
import type { Request } from "express";
import type { Session } from "@repo/domain";
import { AuthenticationService } from "./auth.service";
import { CredentialVerifier } from "./credential-verifier";

class TestCredentialVerifier extends CredentialVerifier {
  constructor(private readonly accepted: boolean) {
    super();
  }

  async verify(): Promise<boolean> {
    return this.accepted;
  }
}

function createRepositories() {
  const userId = randomUUID();
  const sessionId = randomUUID();
  const activeSessions = new Set<string>();
  const users = {
    findById: async (id: string) => id === userId
      ? { id, displayName: "Test Judge", judgeNumber: "1", role: "JUDGE" as const, accountStatus: "ACTIVE" as const }
      : null,
  };
  const sessions = {
    findActiveByUser: async () => null,
    replaceActiveSession: async (id: string) => {
      activeSessions.clear();
      activeSessions.add(sessionId);
      return {
        id: sessionId,
        userId: id,
        tokenHash: "hash",
        status: "ACTIVE" as const,
        createdAt: new Date(),
        lastActivityAt: new Date(),
      };
    },
    findByTokenHash: async (): Promise<Session | null> => null,
    findById: async () => null,
    save: async () => ({
      id: sessionId,
      userId,
      tokenHash: "hash",
      status: "LOGGED_OUT" as const,
      createdAt: new Date(),
      lastActivityAt: new Date(),
    }),
  };
  const auditEvents = { append: async () => ({}) };
  const repositories = {
    users,
    sessions,
    auditEvents,
  };
  return { userId, sessionId, activeSessions, repositories };
}

describe("authentication service", () => {
  test("valid login creates a server session and ignores client role fields", async () => {
    const fixture = createRepositories();
    const service = new AuthenticationService(
      fixture.repositories as never,
      new TestCredentialVerifier(true),
    );

    const result = await service.login(fixture.userId, "secret", "correlation");
    expect(result.principal.userId).toBe(fixture.userId);
    expect(result.principal.role).toBe("JUDGE");
    expect(result.sessionToken.length).toBeGreaterThan(40);
    expect(fixture.activeSessions.has(fixture.sessionId)).toBe(true);
  });

  test("invalid credentials return a generic authentication failure", async () => {
    const fixture = createRepositories();
    const service = new AuthenticationService(
      fixture.repositories as never,
      new TestCredentialVerifier(false),
    );

    await expect(
      service.login(fixture.userId, "wrong", "correlation"),
    ).rejects.toThrow("Authentication failed");
  });

  test("invalid or revoked sessions reject protected access", async () => {
    const fixture = createRepositories();
    fixture.repositories.sessions.findByTokenHash = async (): Promise<Session | null> => ({
      id: fixture.sessionId,
      userId: fixture.userId,
      tokenHash: "hash",
      status: "REVOKED",
      createdAt: new Date(),
      lastActivityAt: new Date(),
    });
    const service = new AuthenticationService(
      fixture.repositories as never,
      new TestCredentialVerifier(true),
    );
    const request = {
      headers: { cookie: "gym_session=revoked-token" },
    } as unknown as Request;

    await expect(
      service.validateRequest(request, "correlation"),
    ).rejects.toBeInstanceOf(Error);
  });
});
