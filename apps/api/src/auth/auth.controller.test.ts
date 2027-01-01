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
        username: "test_judge",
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
        username: "test_judge",
        password: "secret",
        userId: "attacker-selected-user",
        role: "ADMINISTRATOR",
        judgeNumber: "999",
      },
      request,
      response,
    );

    expect(login).toHaveBeenCalledWith(
      "test_judge",
      "secret",
      expect.any(String),
    );
    expect(result.role).toBe("JUDGE");
    expect(result).not.toHaveProperty("sessionToken");
  });
});
