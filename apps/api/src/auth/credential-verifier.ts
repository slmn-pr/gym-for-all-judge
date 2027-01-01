import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

export function normalizeUsername(username: string): string {
  return username.trim().normalize("NFKC").toLowerCase();
}

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keyLength: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>;

export abstract class CredentialVerifier {
  abstract verify(username: string, password: string, legacyAccountId?: string): Promise<boolean>;
}

export async function hashPasswordAsync(
  password: string,
  parameters = { N: 16384, r: 8, p: 1 },
): Promise<string> {
  if (!password) {
    throw new Error("Password must not be empty");
  }
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 32, parameters);
  return `scrypt$${parameters.N}$${parameters.r}$${parameters.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const parts = encoded.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (![N, r, p].every(Number.isSafeInteger) || N <= 1 || r <= 0 || p <= 0) {
    return false;
  }
  try {
    const saltText = parts[4];
    const hashText = parts[5];
    if (!saltText || !hashText) {
      return false;
    }
    const salt = Buffer.from(saltText, "base64");
    const expected = Buffer.from(hashText, "base64");
    const actual = await scrypt(password, salt, expected.length, { N, r, p });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export class EnvironmentCredentialVerifier extends CredentialVerifier {
  constructor(private readonly credentialsJson?: string) {
    super();
  }

  async verify(username: string, password: string, legacyAccountId?: string): Promise<boolean> {
    const credentialsJson = process.env.AUTH_CREDENTIALS ?? this.credentialsJson;
    if (!credentialsJson) {
      return false;
    }
    try {
      const credentials = JSON.parse(credentialsJson) as Record<string, unknown>;
      const normalized = normalizeUsername(username);
      const encoded = credentials[normalized] ?? (legacyAccountId ? credentials[legacyAccountId] : undefined);
      if (typeof encoded !== "string") {
        await verifyPassword(password, "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
        return false;
      }
      return verifyPassword(password, encoded);
    } catch {
      return false;
    }
  }
}

export class InMemoryCredentialVerifier extends CredentialVerifier {
  private readonly credentials = new Map<string, string>();

  async add(username: string, password: string): Promise<void> {
    this.credentials.set(normalizeUsername(username), await hashPasswordAsync(password));
  }

  async verify(username: string, password: string, _legacyAccountId?: string): Promise<boolean> {
    const encoded = this.credentials.get(normalizeUsername(username));
    if (!encoded) {
      await verifyPassword(password, "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
      return false;
    }
    return verifyPassword(password, encoded);
  }
}
