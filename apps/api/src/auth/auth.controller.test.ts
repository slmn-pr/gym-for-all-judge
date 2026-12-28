import { AuthController } from "./auth.controller";

describe("authentication controller", () => {
  test("login ignores client-supplied user, role, and judge identity fields", async () => {
    const login = jest.fn(async (accountId: string, password: string, correlationId: string) => {
      void password;
      void correlationId;
      return ({
      sessionToken: "opaque-token",
      principal: {
        userId: accountId,
        role: "JUDGE" as const,
        displayName: "Server User",
        judgeNumber: "1",
        sessionId: "server-session",
      },
      });
    });
    const setSessionCookie = jest.fn();
    const authentication = { login, setSessionCookie } as never;
    const controller = new AuthController(authentication);
    const response = {} as never;
    const request = {
      headers: {},
    } as never;

    const result = await controller.login(
      {
        accountId: "00000000-0000-0000-0000-000000000001",
        password: "secret",
        userId: "attacker-selected-user",
        role: "ADMINISTRATOR",
        judgeNumber: "999",
      },
      request,
      response,
    );

    expect(login).toHaveBeenCalledWith(
      "00000000-0000-0000-0000-000000000001",
      "secret",
      expect.any(String),
    );
    expect(result.role).toBe("JUDGE");
    expect(result).not.toHaveProperty("sessionToken");
  });
});
