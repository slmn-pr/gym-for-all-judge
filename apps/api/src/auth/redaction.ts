const REDACTED_KEYS = new Set([
  "password",
  "credential",
  "token",
  "session",
  "cookie",
  "authorization",
  "secret",
]);

export function redactSensitive(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSensitive);
  }
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      output[key] = REDACTED_KEYS.has(key.toLowerCase()) ? "[REDACTED]" : redactSensitive(nested);
    }
    return output;
  }
  return value;
}
