CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE "Role" AS ENUM ('JUDGE', 'COMPETITION_SECRETARY', 'ADMINISTRATOR');
CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'DEACTIVATED');
CREATE TYPE "TeamStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "JudgeAssignmentStatus" AS ENUM ('ACTIVE', 'INACTIVE');
CREATE TYPE "SessionStatus" AS ENUM ('ACTIVE', 'REPLACED', 'REVOKED', 'LOGGED_OUT', 'EXPIRED');
CREATE TYPE "ScoringFormStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

CREATE TABLE "User" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "displayName" TEXT NOT NULL,
  "judgeNumber" TEXT,
  "role" "Role" NOT NULL,
  "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "Competition" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" TEXT NOT NULL,
  "competitionDate" DATE NOT NULL,
  "venue" TEXT NOT NULL,
  "festivalType" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "Team" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "competitionId" UUID NOT NULL REFERENCES "Competition"("id") ON DELETE RESTRICT,
  "name" TEXT NOT NULL,
  "teamNumber" TEXT NOT NULL,
  "coachName" TEXT NOT NULL,
  "performanceTheme" TEXT NOT NULL,
  "performanceOrder" INTEGER NOT NULL,
  "status" "TeamStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Team_competition_order_key" UNIQUE ("competitionId", "performanceOrder")
);

CREATE TABLE "JudgeAssignment" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "competitionId" UUID NOT NULL REFERENCES "Competition"("id") ON DELETE RESTRICT,
  "judgeId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "judgeNumber" TEXT,
  "status" "JudgeAssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "JudgeAssignment_competition_judge_key" UNIQUE ("competitionId", "judgeId")
);

CREATE TABLE "Session" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "status" "SessionStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "invalidationReason" TEXT,
  "invalidationAt" TIMESTAMP(3)
);

CREATE UNIQUE INDEX "Session_one_active_per_user"
ON "Session"("userId")
WHERE "status" = 'ACTIVE';

CREATE TABLE "ScoringConfiguration" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "competitionId" UUID REFERENCES "Competition"("id") ON DELETE RESTRICT,
  "version" INTEGER NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT FALSE,
  "approvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ScoringConfiguration_competition_version_key"
    UNIQUE ("competitionId", "version")
);

CREATE TABLE "ScoringSection" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "configurationId" UUID NOT NULL REFERENCES "ScoringConfiguration"("id") ON DELETE CASCADE,
  "key" TEXT NOT NULL,
  "displayName" TEXT,
  "displayOrder" INTEGER NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT "ScoringSection_configuration_key_key" UNIQUE ("configurationId", "key"),
  CONSTRAINT "ScoringSection_configuration_order_key" UNIQUE ("configurationId", "displayOrder")
);

CREATE TABLE "ScoringCriterion" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "configurationId" UUID NOT NULL REFERENCES "ScoringConfiguration"("id") ON DELETE CASCADE,
  "sectionId" UUID NOT NULL REFERENCES "ScoringSection"("id") ON DELETE CASCADE,
  "key" TEXT NOT NULL,
  "displayName" TEXT,
  "displayOrder" INTEGER NOT NULL,
  "required" BOOLEAN NOT NULL DEFAULT TRUE,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT "ScoringCriterion_configuration_key_key" UNIQUE ("configurationId", "key"),
  CONSTRAINT "ScoringCriterion_section_order_key" UNIQUE ("sectionId", "displayOrder")
);

CREATE TABLE "ScoringForm" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "competitionId" UUID NOT NULL REFERENCES "Competition"("id") ON DELETE RESTRICT,
  "teamId" UUID NOT NULL REFERENCES "Team"("id") ON DELETE RESTRICT,
  "assignmentId" UUID NOT NULL REFERENCES "JudgeAssignment"("id") ON DELETE RESTRICT,
  "status" "ScoringFormStatus" NOT NULL DEFAULT 'NOT_STARTED',
  "revision" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "acknowledgedAt" TIMESTAMP(3),
  CONSTRAINT "ScoringForm_identity_key" UNIQUE ("competitionId", "teamId", "assignmentId")
);

CREATE TABLE "DraftCriterionValue" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "formId" UUID NOT NULL REFERENCES "ScoringForm"("id") ON DELETE CASCADE,
  "criterionId" UUID NOT NULL REFERENCES "ScoringCriterion"("id") ON DELETE RESTRICT,
  "value" DECIMAL(4,1) NOT NULL,
  "revision" INTEGER NOT NULL,
  "acknowledgedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DraftCriterionValue_form_criterion_key" UNIQUE ("formId", "criterionId"),
  CONSTRAINT "DraftCriterionValue_approved_scale_check"
    CHECK ("value" IN (0, 0.2, 0.4, 0.6, 0.8, 1))
);

CREATE TABLE "FinalSubmission" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "formId" UUID NOT NULL UNIQUE REFERENCES "ScoringForm"("id") ON DELETE RESTRICT,
  "configurationId" UUID NOT NULL REFERENCES "ScoringConfiguration"("id") ON DELETE RESTRICT,
  "idempotencyKey" TEXT NOT NULL,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "isImmutable" BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT "FinalSubmission_form_idempotency_key" UNIQUE ("formId", "idempotencyKey")
);

CREATE TABLE "CriterionSnapshot" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "finalSubmissionId" UUID NOT NULL REFERENCES "FinalSubmission"("id") ON DELETE RESTRICT,
  "criterionId" UUID NOT NULL REFERENCES "ScoringCriterion"("id") ON DELETE RESTRICT,
  "sectionKeySnapshot" TEXT NOT NULL,
  "sectionNameSnapshot" TEXT,
  "criterionKeySnapshot" TEXT NOT NULL,
  "criterionNameSnapshot" TEXT,
  "displayOrderSnapshot" INTEGER NOT NULL,
  "requiredSnapshot" BOOLEAN NOT NULL,
  "submittedValue" DECIMAL(4,1) NOT NULL,
  CONSTRAINT "CriterionSnapshot_submission_criterion_key"
    UNIQUE ("finalSubmissionId", "criterionId"),
  CONSTRAINT "CriterionSnapshot_approved_scale_check"
    CHECK ("submittedValue" IN (0, 0.2, 0.4, 0.6, 0.8, 1))
);

CREATE TABLE "ScoreCorrection" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "finalSubmissionId" UUID NOT NULL REFERENCES "FinalSubmission"("id") ON DELETE RESTRICT,
  "criterionId" UUID NOT NULL REFERENCES "ScoringCriterion"("id") ON DELETE RESTRICT,
  "sequence" INTEGER NOT NULL,
  "effectiveResultVersion" INTEGER NOT NULL,
  "previousValue" DECIMAL(4,1) NOT NULL,
  "newValue" DECIMAL(4,1) NOT NULL,
  "effectiveBefore" DECIMAL(4,1) NOT NULL,
  "effectiveAfter" DECIMAL(4,1) NOT NULL,
  "reason" TEXT NOT NULL,
  "actorId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
  "correlationId" TEXT,
  "correctedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ScoreCorrection_submission_sequence_key"
    UNIQUE ("finalSubmissionId", "sequence"),
  CONSTRAINT "ScoreCorrection_submission_criterion_version_key"
    UNIQUE ("finalSubmissionId", "criterionId", "effectiveResultVersion"),
  CONSTRAINT "ScoreCorrection_previous_scale_check"
    CHECK ("previousValue" IN (0, 0.2, 0.4, 0.6, 0.8, 1)),
  CONSTRAINT "ScoreCorrection_new_scale_check"
    CHECK ("newValue" IN (0, 0.2, 0.4, 0.6, 0.8, 1)),
  CONSTRAINT "ScoreCorrection_effective_before_scale_check"
    CHECK ("effectiveBefore" IN (0, 0.2, 0.4, 0.6, 0.8, 1)),
  CONSTRAINT "ScoreCorrection_effective_after_scale_check"
    CHECK ("effectiveAfter" IN (0, 0.2, 0.4, 0.6, 0.8, 1))
);

CREATE TABLE "EffectiveCriterionValue" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "finalSubmissionId" UUID NOT NULL REFERENCES "FinalSubmission"("id") ON DELETE RESTRICT,
  "criterionId" UUID NOT NULL REFERENCES "ScoringCriterion"("id") ON DELETE RESTRICT,
  "effectiveResultVersion" INTEGER NOT NULL,
  "value" DECIMAL(4,1) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "EffectiveCriterionValue_submission_criterion_version_key"
    UNIQUE ("finalSubmissionId", "criterionId", "effectiveResultVersion"),
  CONSTRAINT "EffectiveCriterionValue_scale_check"
    CHECK ("value" IN (0, 0.2, 0.4, 0.6, 0.8, 1))
);

CREATE TABLE "AuditEvent" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "actorId" UUID REFERENCES "User"("id") ON DELETE SET NULL,
  "eventType" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "competitionId" UUID REFERENCES "Competition"("id") ON DELETE SET NULL,
  "teamId" TEXT,
  "targetType" TEXT,
  "targetId" TEXT,
  "previousValue" JSONB,
  "newValue" JSONB,
  "reason" TEXT,
  "correlationId" TEXT
);

CREATE INDEX "Team_competitionId_idx" ON "Team"("competitionId");
CREATE INDEX "JudgeAssignment_judgeId_idx" ON "JudgeAssignment"("judgeId");
CREATE INDEX "Session_userId_status_idx" ON "Session"("userId", "status");
CREATE INDEX "Session_status_lastActivityAt_idx" ON "Session"("status", "lastActivityAt");
CREATE INDEX "ScoringConfiguration_isActive_idx" ON "ScoringConfiguration"("isActive");
CREATE INDEX "ScoringSection_configurationId_idx" ON "ScoringSection"("configurationId");
CREATE INDEX "ScoringCriterion_configurationId_idx" ON "ScoringCriterion"("configurationId");
CREATE INDEX "ScoringForm_assignmentId_idx" ON "ScoringForm"("assignmentId");
CREATE INDEX "ScoringForm_teamId_idx" ON "ScoringForm"("teamId");
CREATE INDEX "DraftCriterionValue_formId_revision_idx" ON "DraftCriterionValue"("formId", "revision");
CREATE INDEX "FinalSubmission_configurationId_idx" ON "FinalSubmission"("configurationId");
CREATE INDEX "CriterionSnapshot_criterionId_idx" ON "CriterionSnapshot"("criterionId");
CREATE INDEX "ScoreCorrection_actorId_idx" ON "ScoreCorrection"("actorId");
CREATE INDEX "EffectiveCriterionValue_criterionId_idx" ON "EffectiveCriterionValue"("criterionId");
CREATE INDEX "AuditEvent_actorId_occurredAt_idx" ON "AuditEvent"("actorId", "occurredAt");
CREATE INDEX "AuditEvent_competitionId_occurredAt_idx" ON "AuditEvent"("competitionId", "occurredAt");
CREATE INDEX "AuditEvent_eventType_occurredAt_idx" ON "AuditEvent"("eventType", "occurredAt");
CREATE INDEX "AuditEvent_correlationId_idx" ON "AuditEvent"("correlationId");
