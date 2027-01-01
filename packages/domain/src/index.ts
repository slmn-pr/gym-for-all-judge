export const APPLICATION_ROLES = [
  "JUDGE",
  "COMPETITION_SECRETARY",
  "ADMINISTRATOR",
] as const;
export type ApplicationRole = (typeof APPLICATION_ROLES)[number];

export type AccountStatus = "ACTIVE" | "DEACTIVATED";
export type TeamStatus = "ACTIVE" | "INACTIVE";
export type JudgeAssignmentStatus = "ACTIVE" | "INACTIVE";
export type SessionStatus =
  | "ACTIVE"
  | "REPLACED"
  | "REVOKED"
  | "LOGGED_OUT"
  | "EXPIRED";
export type ScoringFormStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export interface User {
  id: string;
  username: string;
  displayName: string;
  judgeNumber?: string;
  role: ApplicationRole;
  accountStatus: AccountStatus;
}

export interface Competition {
  id: string;
  name: string;
  competitionDate: Date;
  venue: string;
  festivalType: string;
}

export interface Team {
  id: string;
  competitionId: string;
  name: string;
  teamNumber: string;
  coachName: string;
  performanceTheme: string;
  performanceOrder: number;
  status: TeamStatus;
}

export interface JudgeAssignment {
  id: string;
  competitionId: string;
  judgeId: string;
  judgeNumber?: string;
  status: JudgeAssignmentStatus;
}

export interface Session {
  id: string;
  userId: string;
  tokenHash: string;
  status: SessionStatus;
  createdAt: Date;
  lastActivityAt: Date;
  invalidationAt?: Date;
  invalidationReason?: string;
}

export interface ScoringConfiguration {
  id: string;
  competitionId?: string;
  version: number;
  isActive: boolean;
  approvedAt?: Date;
}

export interface ScoringSection {
  id: string;
  configurationId: string;
  key: string;
  displayName?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface ScoringCriterion {
  id: string;
  configurationId: string;
  sectionId: string;
  key: string;
  displayName?: string;
  displayOrder: number;
  required: boolean;
  isActive: boolean;
}

export interface ScoringForm {
  id: string;
  competitionId: string;
  teamId: string;
  assignmentId: string;
  configurationId: string;
  status: ScoringFormStatus;
  revision: number;
  acknowledgedAt?: Date;
}

export interface DraftCriterionValue {
  id: string;
  formId: string;
  criterionId: string;
  value: number;
  revision: number;
  acknowledgedAt: Date;
}

export interface FinalSubmission {
  id: string;
  formId: string;
  configurationId: string;
  idempotencyKey: string;
  requestFingerprint?: string;
  submittedAt: Date;
  isImmutable: true;
}

export interface CriterionSnapshot {
  id: string;
  finalSubmissionId: string;
  criterionId: string;
  sectionKeySnapshot: string;
  sectionNameSnapshot?: string;
  criterionKeySnapshot: string;
  criterionNameSnapshot?: string;
  displayOrderSnapshot: number;
  requiredSnapshot: boolean;
  submittedValue: number;
}

export interface ScoreCorrection {
  id: string;
  finalSubmissionId: string;
  criterionId: string;
  sequence: number;
  effectiveResultVersion: number;
  previousValue: number;
  newValue: number;
  effectiveBefore: number;
  effectiveAfter: number;
  reason: string;
  actorId: string;
  correlationId?: string;
  correctedAt: Date;
}

export interface EffectiveCriterionValue {
  id: string;
  finalSubmissionId: string;
  criterionId: string;
  effectiveResultVersion: number;
  value: number;
  isCurrent: boolean;
  updatedAt: Date;
}

export interface AuditEvent {
  id: string;
  actorId?: string;
  eventType: string;
  outcome: string;
  occurredAt: Date;
  competitionId?: string;
  teamId?: string;
  targetType?: string;
  targetId?: string;
  previousValue?: unknown;
  newValue?: unknown;
  reason?: string;
  correlationId?: string;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  updateUsername(id: string, username: string): Promise<User>;
  save(user: Omit<User, "id"> & { id?: string }): Promise<User>;
}

export interface CompetitionRepository {
  findById(id: string): Promise<Competition | null>;
  save(competition: Omit<Competition, "id"> & { id?: string }): Promise<Competition>;
  list(): Promise<Competition[]>;
}

export interface TeamRepository {
  findById(id: string): Promise<Team | null>;
  listByCompetition(competitionId: string): Promise<Team[]>;
  save(team: Omit<Team, "id"> & { id?: string }): Promise<Team>;
}

export interface TeamOrderEntry {
  teamId: string;
  performanceOrder: number;
}

export interface JudgeAssignmentRepository {
  findById(id: string): Promise<JudgeAssignment | null>;
  find(competitionId: string, judgeId: string): Promise<JudgeAssignment | null>;
  listByCompetition(competitionId: string): Promise<JudgeAssignment[]>;
  save(assignment: Omit<JudgeAssignment, "id"> & { id?: string }): Promise<JudgeAssignment>;
}

export interface SessionRepository {
  findById(id: string): Promise<Session | null>;
  findByTokenHash(tokenHash: string): Promise<Session | null>;
  findActiveByUser(userId: string): Promise<Session | null>;
  touchIfActive(
    id: string,
    lastActivityAt: Date,
  ): Promise<boolean>;
  invalidateIfActive(
    id: string,
    status: "REVOKED" | "LOGGED_OUT" | "EXPIRED",
    reason: string,
    invalidatedAt: Date,
  ): Promise<boolean>;
  save(session: Omit<Session, "id" | "createdAt" | "lastActivityAt"> & {
    id?: string;
    createdAt?: Date;
    lastActivityAt?: Date;
  }): Promise<Session>;
  invalidateActiveForUser(
    userId: string,
    reason: string,
    invalidatedAt: Date,
  ): Promise<number>;
  replaceActiveSession(
    userId: string,
    session: Omit<Session, "id" | "createdAt" | "lastActivityAt" | "userId"> & {
      id?: string;
      tokenHash: string;
    },
  ): Promise<Session>;
}

export interface ScoringFormRepository {
  findById(id: string): Promise<ScoringForm | null>;
  findByIdentity(
    competitionId: string,
    teamId: string,
    assignmentId: string,
  ): Promise<ScoringForm | null>;
  save(form: Omit<ScoringForm, "id"> & { id?: string }): Promise<ScoringForm>;
  saveAcknowledgedDraft(
    formId: string,
    expectedRevision: number,
    values: Omit<DraftCriterionValue, "id" | "revision" | "acknowledgedAt" | "formId">[],
  ): Promise<ScoringForm>;
}

export interface SubmissionRepository {
  findById(id: string): Promise<FinalSubmission | null>;
  findByIdempotencyKey(formId: string, idempotencyKey: string): Promise<FinalSubmission | null>;
  save(submission: Omit<FinalSubmission, "id" | "submittedAt"> & {
    id?: string;
    submittedAt?: Date;
  }, snapshots: Omit<CriterionSnapshot, "id" | "finalSubmissionId">[], context: {
    assignmentId: string;
    judgeId: string;
    expectedRevision: number;
  }): Promise<FinalSubmission>;
}

export interface CorrectionRepository {
  listBySubmission(finalSubmissionId: string): Promise<ScoreCorrection[]>;
  append(correction: Omit<ScoreCorrection, "id" | "correctedAt"> & {
    id?: string;
    correctedAt?: Date;
  }): Promise<ScoreCorrection>;
  listEffectiveValues(finalSubmissionId: string): Promise<EffectiveCriterionValue[]>;
}

export interface AuditEventRepository {
  append(event: Omit<AuditEvent, "id" | "occurredAt"> & {
    id?: string;
    occurredAt?: Date;
  }): Promise<AuditEvent>;
  findById(id: string): Promise<AuditEvent | null>;
  listByCorrelation(correlationId: string): Promise<AuditEvent[]>;
}
