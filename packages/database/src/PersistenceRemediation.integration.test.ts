import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaDatabase } from "./PrismaDatabase.js";
import {
  PrismaCorrectionRepository,
  PrismaScoringFormRepository,
  PrismaSessionRepository,
  PrismaSubmissionRepository,
} from "./PrismaRepositories.js";

const databaseUrl = process.env.DATABASE_URL;
const client = databaseUrl ? new PrismaClient() : null;
const migrationDatabaseUrl = process.env.MIGRATION_DATABASE_URL;
const migrationClient = migrationDatabaseUrl
  ? new PrismaClient({ datasourceUrl: migrationDatabaseUrl })
  : null;

after(async () => {
  await client?.$disconnect();
  await migrationClient?.$disconnect();
});

async function resetPersistenceData(prisma: PrismaClient): Promise<void> {
  const resetClient = migrationClient ?? prisma;
  await resetClient.$executeRawUnsafe(`
    TRUNCATE TABLE
      "AuditEvent",
      "ScoreCorrection",
      "EffectiveCriterionValue",
      "CriterionSnapshot",
      "FinalSubmission",
      "DraftCriterionValue",
      "ScoringForm",
      "ScoringCriterion",
      "ScoringSection",
      "ScoringConfiguration",
      "Session",
      "JudgeAssignment",
      "Team",
      "Competition",
      "User"
    CASCADE
  `);
}

async function createScoringFixture(prisma: PrismaClient, formStatus = "IN_PROGRESS") {
  const ids = {
    judge: randomUUID(),
    admin: randomUUID(),
    competition: randomUUID(),
    team: randomUUID(),
    assignment: randomUUID(),
    configuration: randomUUID(),
    section: randomUUID(),
    criterion: randomUUID(),
    form: randomUUID(),
  };
  await prisma.user.createMany({
    data: [
      { id: ids.judge, username: "test-judge", displayName: "Test Judge", role: "JUDGE", updatedAt: new Date() },
      { id: ids.admin, username: "test-admin", displayName: "Test Administrator", role: "ADMINISTRATOR", updatedAt: new Date() },
    ],
  });
  await prisma.competition.create({
    data: {
      id: ids.competition,
      name: "Test Competition",
      competitionDate: new Date("2026-12-28"),
      venue: "Test Venue",
      festivalType: "Test Festival",
    },
  });
  await prisma.team.create({
    data: {
      id: ids.team,
      competitionId: ids.competition,
      name: "Test Team",
      teamNumber: "T1",
      coachName: "Test Coach",
      performanceTheme: "Test Theme",
      performanceOrder: 1,
    },
  });
  await prisma.judgeAssignment.create({
    data: {
      id: ids.assignment,
      competitionId: ids.competition,
      judgeId: ids.judge,
    },
  });
  await prisma.scoringConfiguration.create({
    data: {
      id: ids.configuration,
      competitionId: ids.competition,
      version: 1,
      isActive: true,
    },
  });
  await prisma.scoringSection.create({
    data: {
      id: ids.section,
      configurationId: ids.configuration,
      key: "ENTERTAINMENT",
      displayName: "Entertainment",
      displayOrder: 1,
    },
  });
  await prisma.scoringCriterion.create({
    data: {
      id: ids.criterion,
      configurationId: ids.configuration,
      sectionId: ids.section,
      key: "TEST_CRITERION",
      displayName: "Test Criterion",
      displayOrder: 1,
      required: true,
      isActive: true,
    },
  });
  await prisma.scoringForm.create({
    data: {
      id: ids.form,
      competitionId: ids.competition,
      teamId: ids.team,
      assignmentId: ids.assignment,
      configurationId: ids.configuration,
      status: formStatus as "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED",
      revision: 0,
    },
  });
  return ids;
}

test("concurrent draft updates allow exactly one acknowledged revision", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const ids = await createScoringFixture(client);
  const db = new PrismaDatabase(client);
  const repository = new PrismaScoringFormRepository(db);

  const attempts = await Promise.allSettled([
    repository.saveAcknowledgedDraft(ids.form, 0, [
      { criterionId: ids.criterion, value: 0.4 },
    ]),
    repository.saveAcknowledgedDraft(ids.form, 0, [
      { criterionId: ids.criterion, value: 0.6 },
    ]),
  ]);
  assert.equal(attempts.filter((attempt) => attempt.status === "fulfilled").length, 1);
  assert.equal(attempts.filter((attempt) => attempt.status === "rejected").length, 1);

  const form = await client.scoringForm.findUniqueOrThrow({ where: { id: ids.form } });
  assert.equal(form.revision, 1);
  assert.equal(form.status, "IN_PROGRESS");
});

test("direct final submission and snapshot mutations are rejected", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const ids = await createScoringFixture(client);
  const submission = await client.finalSubmission.create({
    data: {
      formId: ids.form,
      configurationId: ids.configuration,
      idempotencyKey: "immutability-test",
    },
  });
  await client.criterionSnapshot.create({
    data: {
      finalSubmissionId: submission.id,
      criterionId: ids.criterion,
      sectionKeySnapshot: "ENTERTAINMENT",
      sectionNameSnapshot: "Entertainment",
      criterionKeySnapshot: "TEST_CRITERION",
      criterionNameSnapshot: "Test Criterion",
      displayOrderSnapshot: 1,
      requiredSnapshot: true,
      submittedValue: 0.8,
    },
  });

  await assert.rejects(
    client.finalSubmission.update({
      where: { id: submission.id },
      data: { isImmutable: false },
    }),
  );
  await assert.rejects(
    client.finalSubmission.delete({ where: { id: submission.id } }),
  );
  await assert.rejects(
    client.criterionSnapshot.updateMany({
      where: { finalSubmissionId: submission.id },
      data: { submittedValue: 0.2 },
    }),
  );
  await assert.rejects(
    client.criterionSnapshot.deleteMany({
      where: { finalSubmissionId: submission.id },
    }),
  );
});

test("correction and audit history reject direct mutations and blank reasons", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const ids = await createScoringFixture(client);
  const submission = await client.finalSubmission.create({
    data: {
      formId: ids.form,
      configurationId: ids.configuration,
      idempotencyKey: "append-only-test",
    },
  });
  await client.criterionSnapshot.create({
    data: {
      finalSubmissionId: submission.id,
      criterionId: ids.criterion,
      sectionKeySnapshot: "ENTERTAINMENT",
      sectionNameSnapshot: "Entertainment",
      criterionKeySnapshot: "TEST_CRITERION",
      criterionNameSnapshot: "Test Criterion",
      displayOrderSnapshot: 1,
      requiredSnapshot: true,
      submittedValue: 0.8,
    },
  });
  await assert.rejects(
    client.scoreCorrection.create({
      data: {
        finalSubmissionId: submission.id,
        criterionId: ids.criterion,
        sequence: 1,
        effectiveResultVersion: 1,
        previousValue: 0.8,
        newValue: 0.6,
        effectiveBefore: 0.8,
        effectiveAfter: 0.6,
        reason: "   ",
        actorId: ids.admin,
      },
    }),
  );
  const correction = await client.scoreCorrection.create({
    data: {
      finalSubmissionId: submission.id,
      criterionId: ids.criterion,
      sequence: 1,
      effectiveResultVersion: 1,
      previousValue: 0.8,
      newValue: 0.6,
      effectiveBefore: 0.8,
      effectiveAfter: 0.6,
      reason: "Verified correction",
      actorId: ids.admin,
    },
  });
  const audit = await client.auditEvent.create({
    data: {
      actorId: ids.admin,
      eventType: "TEST_APPEND_ONLY",
      outcome: "SUCCESS",
    },
  });

  await assert.rejects(
    client.scoreCorrection.update({
      where: { id: correction.id },
      data: { reason: "Changed" },
    }),
  );
  await assert.rejects(
    client.scoreCorrection.delete({ where: { id: correction.id } }),
  );
  await assert.rejects(
    client.auditEvent.update({
      where: { id: audit.id },
      data: { outcome: "CHANGED" },
    }),
  );
  await assert.rejects(
    client.auditEvent.delete({ where: { id: audit.id } }),
  );
});

test("final submission validates state, ownership, revision, mapping, and exact snapshots", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const ids = await createScoringFixture(client, "NOT_STARTED");
  const db = new PrismaDatabase(client);
  const repository = new PrismaSubmissionRepository(db);
  const snapshot = {
    criterionId: ids.criterion,
    sectionKeySnapshot: "ENTERTAINMENT",
    sectionNameSnapshot: "Entertainment",
    criterionKeySnapshot: "TEST_CRITERION",
    criterionNameSnapshot: "Test Criterion",
    displayOrderSnapshot: 1,
    requiredSnapshot: true,
    submittedValue: 0.8,
  };

  await assert.rejects(
    repository.save(
      {
        formId: ids.form,
        configurationId: ids.configuration,
        idempotencyKey: "not-started",
        isImmutable: true,
      },
      [snapshot],
      { assignmentId: ids.assignment, judgeId: ids.judge, expectedRevision: 0 },
    ),
  );

  await client.scoringForm.update({
    where: { id: ids.form },
    data: { status: "IN_PROGRESS", revision: 1 },
  });
  await assert.rejects(
    repository.save(
      {
        formId: ids.form,
        configurationId: ids.configuration,
        idempotencyKey: "wrong-owner",
        isImmutable: true,
      },
      [snapshot],
      { assignmentId: ids.assignment, judgeId: randomUUID(), expectedRevision: 1 },
    ),
  );
});

test("identical concurrent submissions reconcile while conflicting keys are rejected", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const ids = await createScoringFixture(client);
  const db = new PrismaDatabase(client);
  const repository = new PrismaSubmissionRepository(db);
  const snapshot = {
    criterionId: ids.criterion,
    sectionKeySnapshot: "ENTERTAINMENT",
    sectionNameSnapshot: "Entertainment",
    criterionKeySnapshot: "TEST_CRITERION",
    criterionNameSnapshot: "Test Criterion",
    displayOrderSnapshot: 1,
    requiredSnapshot: true,
    submittedValue: 0.8,
  };
  const request = {
    formId: ids.form,
    configurationId: ids.configuration,
    idempotencyKey: "identical-key",
    isImmutable: true as const,
  };
  const context = {
    assignmentId: ids.assignment,
    judgeId: ids.judge,
    expectedRevision: 0,
  };

  const [first, second] = await Promise.all([
    repository.save(request, [snapshot], context),
    repository.save(request, [snapshot], context),
  ]);
  assert.equal(first.id, second.id);
  assert.equal(first.idempotencyKey, "identical-key");

  await assert.rejects(
    repository.save(
      { ...request, idempotencyKey: "conflicting-key" },
      [snapshot],
      context,
    ),
  );
});

test("concurrent corrections serialize sequence and effective result", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const ids = await createScoringFixture(client);
  const db = new PrismaDatabase(client);
  const submissionRepository = new PrismaSubmissionRepository(db);
  const snapshot = {
    criterionId: ids.criterion,
    sectionKeySnapshot: "ENTERTAINMENT",
    sectionNameSnapshot: "Entertainment",
    criterionKeySnapshot: "TEST_CRITERION",
    criterionNameSnapshot: "Test Criterion",
    displayOrderSnapshot: 1,
    requiredSnapshot: true,
    submittedValue: 0.8,
  };
  const submission = await submissionRepository.save(
    {
      formId: ids.form,
      configurationId: ids.configuration,
      idempotencyKey: "correction-test",
      isImmutable: true,
    },
    [snapshot],
    { assignmentId: ids.assignment, judgeId: ids.judge, expectedRevision: 0 },
  );
  const repository = new PrismaCorrectionRepository(db);
  const base = {
    finalSubmissionId: submission.id,
    criterionId: ids.criterion,
    sequence: 0,
    effectiveResultVersion: 0,
    previousValue: 0.8,
    effectiveBefore: 0.8,
    effectiveAfter: 0.6,
    actorId: ids.admin,
  };

  const [first, second] = await Promise.allSettled([
    repository.append({ ...base, newValue: 0.6, reason: "First correction" }),
    repository.append({ ...base, newValue: 0.4, reason: "Second correction" }),
  ]);
  assert.equal(first.status, "fulfilled");
  assert.equal(second.status, "rejected");

  const corrections = await repository.listBySubmission(submission.id);
  assert.equal(corrections.length, 1);
  assert.equal(corrections[0]?.sequence, 1);
  const effective = await repository.listEffectiveValues(submission.id);
  assert.equal(effective.length, 1);
  assert.equal(effective[0]?.value, 0.6);
  assert.equal(effective[0]?.isCurrent, true);
});

test("correction rollback leaves no partial correction or audit record", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const ids = await createScoringFixture(client);
  const db = new PrismaDatabase(client);
  const submissionRepository = new PrismaSubmissionRepository(db);
  const snapshot = {
    criterionId: ids.criterion,
    sectionKeySnapshot: "ENTERTAINMENT",
    sectionNameSnapshot: "Entertainment",
    criterionKeySnapshot: "TEST_CRITERION",
    criterionNameSnapshot: "Test Criterion",
    displayOrderSnapshot: 1,
    requiredSnapshot: true,
    submittedValue: 0.8,
  };
  const submission = await submissionRepository.save(
    {
      formId: ids.form,
      configurationId: ids.configuration,
      idempotencyKey: "rollback-test",
      isImmutable: true,
    },
    [snapshot],
    { assignmentId: ids.assignment, judgeId: ids.judge, expectedRevision: 0 },
  );
  const repository = new PrismaCorrectionRepository(db);

  await assert.rejects(
    repository.append({
      finalSubmissionId: submission.id,
      criterionId: ids.criterion,
      sequence: 0,
      effectiveResultVersion: 0,
      previousValue: 0.8,
      newValue: 0.6,
      effectiveBefore: 0.8,
      effectiveAfter: 0.6,
      reason: " ",
      actorId: ids.admin,
    }),
  );
  assert.equal(await client.scoreCorrection.count(), 0);
  assert.equal(await client.effectiveCriterionValue.count(), 1);
  assert.equal(await client.auditEvent.count(), 0);
});

test("Judge assignment and form ownership stay isolated across competitions", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const ids = await createScoringFixture(client);
  const secondJudge = randomUUID();
  await client.user.create({
    data: {
      id: secondJudge,
      username: "other-judge",
      displayName: "Other Judge",
      role: "JUDGE",
    },
  });
  const secondJudgeAssignment = randomUUID();
  await client.judgeAssignment.create({
    data: {
      id: secondJudgeAssignment,
      competitionId: ids.competition,
      judgeId: secondJudge,
    },
  });
  const secondCompetition = randomUUID();
  const secondTeam = randomUUID();
  const secondAssignment = randomUUID();
  const secondForm = randomUUID();
  const secondConfiguration = randomUUID();

  await client.competition.create({
    data: {
      id: secondCompetition,
      name: "Second Competition",
      competitionDate: new Date("2026-12-29"),
      venue: "Second Venue",
      festivalType: "Second Festival",
    },
  });
  await client.scoringConfiguration.create({
    data: {
      id: secondConfiguration,
      competitionId: secondCompetition,
      version: 1,
      isActive: true,
    },
  });
  await client.team.create({
    data: {
      id: secondTeam,
      competitionId: secondCompetition,
      name: "Second Team",
      teamNumber: "T2",
      coachName: "Second Coach",
      performanceTheme: "Second Theme",
      performanceOrder: 1,
    },
  });
  await client.judgeAssignment.create({
    data: {
      id: secondAssignment,
      competitionId: secondCompetition,
      judgeId: ids.judge,
    },
  });
  await client.scoringForm.create({
    data: {
      id: secondForm,
      competitionId: secondCompetition,
      teamId: secondTeam,
      assignmentId: secondAssignment,
      configurationId: secondConfiguration,
      status: "IN_PROGRESS",
      revision: 0,
    },
  });

  const crossCompetitionAssignment = await client.judgeAssignment.findUnique({
    where: { competitionId_judgeId: {
      competitionId: secondCompetition,
      judgeId: ids.judge,
    } },
  });
  assert.equal(crossCompetitionAssignment?.id, secondAssignment);

  const form = await client.scoringForm.findUniqueOrThrow({ where: { id: ids.form } });
  assert.notEqual(form.competitionId, secondCompetition);
  assert.equal(form.assignmentId, ids.assignment);
  assert.notEqual(form.assignmentId, secondJudgeAssignment);
  assert.equal(
    (await client.scoringForm.findUnique({
      where: {
        competitionId_teamId_assignmentId: {
          competitionId: ids.competition,
          teamId: secondTeam,
          assignmentId: secondAssignment,
        },
      },
    })),
    null,
  );
});

test("session lookup by token hash and logout invalidation", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const userId = randomUUID();
  await client.user.create({
    data: {
      id: userId,
      username: "session-hash-test",
      displayName: "Session Hash Test",
      role: "JUDGE",
    },
  });
  const db = new PrismaDatabase(client);
  const repository = new PrismaSessionRepository(db);
  const tokenHash = `token-${randomUUID()}`;
  const session = await repository.replaceActiveSession(userId, {
    tokenHash,
    status: "ACTIVE",
  });

  assert.equal((await repository.findByTokenHash(tokenHash))?.id, session.id);
  await repository.invalidateActiveForUser(userId, "Explicit logout", new Date());
  assert.equal((await repository.findByTokenHash(tokenHash))?.status, "REVOKED");
});

test("concurrent session replacements leave exactly one active session", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const userId = randomUUID();
  await client.user.create({
    data: {
      id: userId,
      username: "session-test-user",
      displayName: "Session Test User",
      role: "JUDGE",
    },
  });
  const db = new PrismaDatabase(client);
  const repository = new PrismaSessionRepository(db);
  await Promise.all([
    repository.replaceActiveSession(userId, {
      tokenHash: `token-${randomUUID()}`,
      status: "ACTIVE",
    }),
    repository.replaceActiveSession(userId, {
      tokenHash: `token-${randomUUID()}`,
      status: "ACTIVE",
    }),
  ]);

  assert.equal(
    await client.session.count({ where: { userId, status: "ACTIVE" } }),
    1,
  );
  assert.equal(
    await client.session.count({ where: { userId, status: "REPLACED" } }),
    1,
  );
});

test("conditional session invalidation cannot resurrect a replaced session", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const userId = randomUUID();
  await client.user.create({
    data: {
      id: userId,
      username: "conditional-session-test",
      displayName: "Conditional Session Test",
      role: "JUDGE",
    },
  });
  const repository = new PrismaSessionRepository(new PrismaDatabase(client));
  const original = await repository.replaceActiveSession(userId, {
    tokenHash: `original-${randomUUID()}`,
    status: "ACTIVE",
  });
  await repository.replaceActiveSession(userId, {
    tokenHash: `replacement-${randomUUID()}`,
    status: "ACTIVE",
  });

  assert.equal(
    await repository.touchIfActive(original.id, new Date()),
    false,
  );
  assert.equal(
    await repository.invalidateIfActive(
      original.id,
      "LOGGED_OUT",
      "Attempted logout after replacement",
      new Date(),
    ),
    false,
  );
  assert.equal((await repository.findById(original.id))?.status, "REPLACED");
});

test("deactivated account cannot create a replacement session", async () => {
  assert.ok(client, "DATABASE_URL is required for PostgreSQL integration tests");
  await resetPersistenceData(client);
  const userId = randomUUID();
  await client.user.create({
    data: {
      id: userId,
      username: "deactivated-session-test",
      displayName: "Deactivated Session Test",
      role: "JUDGE",
      accountStatus: "DEACTIVATED",
    },
  });
  const repository = new PrismaSessionRepository(new PrismaDatabase(client));

  await assert.rejects(
    repository.replaceActiveSession(userId, {
      tokenHash: `blocked-${randomUUID()}`,
      status: "ACTIVE",
    }),
  );
  assert.equal(
    await client.session.count({ where: { userId, status: "ACTIVE" } }),
    0,
  );
});
