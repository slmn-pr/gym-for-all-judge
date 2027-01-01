import { z } from "zod";

const environmentSchema = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().positive().default(3000),
  PUBLIC_API_ORIGIN: z.string().optional(),
  SESSION_IDLE_TIMEOUT_MS: z.coerce.number().int().positive().optional(),
  SESSION_ABSOLUTE_LIFETIME_MS: z.coerce.number().int().positive().optional(),
  AUTH_FAILED_LOGIN_THRESHOLD: z.coerce.number().int().positive().optional(),
  AUTH_LOCKOUT_DURATION_MS: z.coerce.number().int().positive().optional(),
  AUTH_CREDENTIALS: z.string().optional(),
});

export function validateEnvironment(environment: Record<string, unknown>) {
  return environmentSchema.parse(environment);
}
