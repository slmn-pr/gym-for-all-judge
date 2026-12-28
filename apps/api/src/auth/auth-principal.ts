import type { ApplicationRole } from "@repo/domain";

export interface AuthPrincipal {
  userId: string;
  role: ApplicationRole;
  displayName: string;
  judgeNumber?: string;
  sessionId: string;
}
