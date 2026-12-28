import {
  hashPasswordAsync,
  InMemoryCredentialVerifier,
  verifyPassword,
} from "./credential-verifier";

describe("credential verification", () => {
  test("password hashes verify with scrypt and unique salts", async () => {
    const first = await hashPasswordAsync("correct horse battery staple");
    const second = await hashPasswordAsync("correct horse battery staple");

    expect(await verifyPassword("correct horse battery staple", first)).toBe(true);
    expect(await verifyPassword("wrong password", first)).toBe(false);
    expect(first).not.toBe(second);
  });

  test("in-memory credential verifier rejects unknown accounts and wrong passwords", async () => {
    const verifier = new InMemoryCredentialVerifier();
    await verifier.add("judge-1", "secret");

    expect(await verifier.verify("judge-1", "secret")).toBe(true);
    expect(await verifier.verify("judge-1", "wrong")).toBe(false);
    expect(await verifier.verify("unknown", "secret")).toBe(false);
  });
});
