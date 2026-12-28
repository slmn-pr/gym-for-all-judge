import { redactSensitive } from "./redaction";

describe("sensitive redaction", () => {
  test("redaction removes credential, token, and authorization fields", () => {
    const redacted = redactSensitive({
      password: "secret",
      token: "opaque",
      nested: { authorization: "Bearer secret", outcome: "FAILURE" },
    }) as Record<string, unknown>;

    expect(redacted.password).toBe("[REDACTED]");
    expect(redacted.token).toBe("[REDACTED]");
    expect(redacted.nested).toEqual({
      authorization: "[REDACTED]",
      outcome: "FAILURE",
    });
  });
});
