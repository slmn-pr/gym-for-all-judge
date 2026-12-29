import type { ApplicationRole } from "@repo/domain";
import { ForbiddenException } from "@nestjs/common";

export type AuthorizationCapability =
  | "READ_COMPETITION"
  | "READ_TEAM"
  | "MANAGE_COMPETITION"
  | "MANAGE_TEAM"
  | "READ_OWN_FORM"
  | "READ_OWN_DRAFT"
  | "SAVE_OWN_DRAFT"
  | "FINALIZE_OWN_FORM"
  | "READ_SUBMITTED_RESULTS"
  | "READ_EFFECTIVE_RESULTS"
  | "READ_JUDGING_STATUS"
  | "MANAGE_JUDGE_ACCOUNT"
  | "MANAGE_JUDGE_ASSIGNMENT"
  | "MANAGE_SESSION"
  | "READ_AUDIT"
  | "READ_CORRECTION_HISTORY"
  | "CORRECT_SUBMITTED_SCORE"
  | "EXPORT_RESULTS";

const POLICIES: Record<ApplicationRole, ReadonlySet<AuthorizationCapability>> = {
  JUDGE: new Set([
    "READ_COMPETITION",
    "READ_TEAM",
    "READ_OWN_FORM",
    "READ_OWN_DRAFT",
    "SAVE_OWN_DRAFT",
    "FINALIZE_OWN_FORM",
  ]),
  COMPETITION_SECRETARY: new Set([
    "READ_COMPETITION",
    "READ_TEAM",
    "READ_SUBMITTED_RESULTS",
    "READ_EFFECTIVE_RESULTS",
    "READ_JUDGING_STATUS",
    "EXPORT_RESULTS",
  ]),
  ADMINISTRATOR: new Set([
    "READ_COMPETITION",
    "READ_TEAM",
    "MANAGE_COMPETITION",
    "MANAGE_TEAM",
    "READ_OWN_FORM",
    "READ_SUBMITTED_RESULTS",
    "READ_EFFECTIVE_RESULTS",
    "READ_JUDGING_STATUS",
    "MANAGE_JUDGE_ACCOUNT",
    "MANAGE_JUDGE_ASSIGNMENT",
    "MANAGE_SESSION",
    "READ_AUDIT",
    "READ_CORRECTION_HISTORY",
    "CORRECT_SUBMITTED_SCORE",
    "EXPORT_RESULTS",
  ]),
};

export class AuthorizationPolicy {
  can(role: ApplicationRole, capability: AuthorizationCapability): boolean {
    return POLICIES[role]?.has(capability) ?? false;
  }

  require(role: ApplicationRole, capability: AuthorizationCapability): void {
    if (!this.can(role, capability)) {
      throw new ForbiddenException("Forbidden");
    }
  }
}
