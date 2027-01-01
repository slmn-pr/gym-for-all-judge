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
    findByUsername: async (username: string) => username === "test_judge"
      ? { id: userId, username: "test_judge", displayName: "Test Judge", judgeNumber: "1", role: "JUDGE" as const, accountStatus: "ACTIVE" as const }
      : null,
    findById: async (id: string) => id === userId
      ? { id, username: "test_judge", displayName: "Test Judge", judgeNumber: "1", role: "JUDGE" as const, accountStatus: "ACTIVE" as const }
      : null,
  };
  const sessions = {
    findActiveByUser: async () => null,
    touchIfActive: async () => true,
    invalidateIfActive: async () => true,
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
    findById: async (): Promise<Session | null> => null,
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

    const result = await service.login("Test_Judge", "secret", "correlation");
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
      service.login(      "test_judge", "wrong", "correlation"),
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

  test("logout invalidates only the server session", async () => {
    const fixture = createRepositories();
    let invalidated = false;
    fixture.repositories.sessions.invalidateIfActive = async () => {
      invalidated = true;
      return true;
    };
    fixture.repositories.sessions.findById = async (): Promise<Session | null> => ({
      id: fixture.sessionId,
      userId: fixture.userId,
      tokenHash: "hash",
      status: "ACTIVE",
      createdAt: new Date(),
      lastActivityAt: new Date(),
    });
    const service = new AuthenticationService(
      fixture.repositories as never,
      new TestCredentialVerifier(true),
    );

    await service.logout({
      userId: fixture.userId,
      username: "test_judge",
      role: "JUDGE",
      displayName: "Test Judge",
      sessionId: fixture.sessionId,
    }, "correlation");

    expect(invalidated).toBe(true);
  });

  test("concurrent replacement makes a formerly active session fail validation", async () => {
    const fixture = createRepositories();
    fixture.repositories.sessions.findByTokenHash = async (): Promise<Session | null> => ({
      id: fixture.sessionId,
      userId: fixture.userId,
      tokenHash: "hash",
      status: "REPLACED",
      createdAt: new Date(),
      lastActivityAt: new Date(),
    });
    const service = new AuthenticationService(
      fixture.repositories as never,
      new TestCredentialVerifier(true),
    );
    const request = {
      headers: { cookie: "gym_session=old-token" },
    } as unknown as Request;

    await expect(
      service.validateRequest(request, "correlation"),
    ).rejects.toThrow("Authentication required");
  });

  test("missing authentication cookie rejects protected access", async () => {
    const fixture = createRepositories();
    const service = new AuthenticationService(
      fixture.repositories as never,
      new TestCredentialVerifier(true),
    );
    const request = { headers: {} } as unknown as Request;

    await expect(
      service.validateRequest(request, "correlation"),
    ).rejects.toThrow("Authentication required");
  });

  test("deactivated account cannot validate an active session", async () => {
    const fixture = createRepositories();
    fixture.repositories.users.findById = (async (id: string) => id === fixture.userId
      ? {
          id,
          displayName: "Test Judge",
          judgeNumber: "1",
          role: "JUDGE" as const,
          accountStatus: "DEACTIVATED" as const,
        }
      : null) as never;
    fixture.repositories.sessions.findByTokenHash = async (): Promise<Session | null> => ({
      id: fixture.sessionId,
      userId: fixture.userId,
      tokenHash: "hash",
      status: "ACTIVE",
      createdAt: new Date(),
      lastActivityAt: new Date(),
    });
    const service = new AuthenticationService(
      fixture.repositories as never,
      new TestCredentialVerifier(true),
    );
    const request = {
      headers: { cookie: "gym_session=active-token" },
    } as unknown as Request;

    await expect(
      service.validateRequest(request, "correlation"),
    ).rejects.toThrow("Authentication required");
  });

  test("expired session rejects protected access", async () => {
    const fixture = createRepositories();
    const expired = new Date(Date.now() - 24 * 60 * 60 * 1000);
    fixture.repositories.sessions.findByTokenHash = async (): Promise<Session | null> => ({
      id: fixture.sessionId,
      userId: fixture.userId,
      tokenHash: "hash",
      status: "ACTIVE",
      createdAt: expired,
      lastActivityAt: expired,
    });
    process.env.SESSION_ABSOLUTE_LIFETIME_MS = "60000";
    const service = new AuthenticationService(
      fixture.repositories as never,
      new TestCredentialVerifier(true),
    );
    delete process.env.SESSION_ABSOLUTE_LIFETIME_MS;
    const request = {
      headers: { cookie: "gym_session=expired-token" },
    } as unknown as Request;

    await expect(
      service.validateRequest(request, "correlation"),
    ).rejects.toThrow("Authentication required");
  });
});
