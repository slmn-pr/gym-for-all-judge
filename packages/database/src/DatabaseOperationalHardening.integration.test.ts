import assert from "node:assert/strict";
import test, { after } from "node:test";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const runtimeDatabaseUrl = process.env.DATABASE_URL;
const migrationDatabaseUrl = process.env.MIGRATION_DATABASE_URL;
const runtime = runtimeDatabaseUrl ? new PrismaClient() : null;
const migration = migrationDatabaseUrl
  ? new PrismaClient({ datasourceUrl: migrationDatabaseUrl })
  : null;

after(async () => {
  await runtime?.$disconnect();
  await migration?.$disconnect();
});

async function resetData(client: PrismaClient): Promise<void> {
  await client.$executeRawUnsafe(`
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

async function createFixture(client: PrismaClient) {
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
  await client.user.createMany({
    data: [
      { id: ids.judge, username: "runtime-judge", displayName: "Runtime Judge", role: "JUDGE", updatedAt: new Date() },
      { id: ids.admin, username: "runtime-admin", displayName: "Runtime Admin", role: "ADMINISTRATOR", updatedAt: new Date() },
    ],
  });
  await client.competition.create({
    data: {
      id: ids.competition,
      name: "Runtime Fixture",
      competitionDate: new Date("2026-12-28"),
      venue: "Test Venue",
      festivalType: "Test Festival",
    },
  });
  await client.team.create({
    data: {
      id: ids.team,
      competitionId: ids.competition,
      name: "Runtime Team",
      teamNumber: "RT1",
      coachName: "Test Coach",
      performanceTheme: "Test Theme",
      performanceOrder: 1,
    },
  });
  await client.judgeAssignment.create({
    data: {
      id: ids.assignment,
      competitionId: ids.competition,
      judgeId: ids.judge,
    },
  });
  await client.scoringConfiguration.create({
    data: {
      id: ids.configuration,
      competitionId: ids.competition,
      version: 1,
      isActive: true,
    },
  });
  await client.scoringSection.create({
    data: {
      id: ids.section,
      configurationId: ids.configuration,
      key: "ENTERTAINMENT",
      displayName: "Entertainment",
      displayOrder: 1,
    },
  });
  await client.scoringCriterion.create({
    data: {
      id: ids.criterion,
      configurationId: ids.configuration,
      sectionId: ids.section,
      key: "RUNTIME_CRITERION",
      displayName: "Runtime Criterion",
      displayOrder: 1,
      required: true,
      isActive: true,
    },
  });
  await client.scoringForm.create({
    data: {
      id: ids.form,
      competitionId: ids.competition,
      teamId: ids.team,
      assignmentId: ids.assignment,
      configurationId: ids.configuration,
      status: "IN_PROGRESS",
      revision: 0,
    },
  });
  return ids;
}

test("runtime role retains required application operations and reads", async () => {
  assert.ok(runtime, "DATABASE_URL must use gym_app_runtime");
  assert.ok(migration, "MIGRATION_DATABASE_URL must use gym_app_migration");
  assert.equal(
    (await runtime.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`) [0]?.current_user,
    "gym_app_runtime",
  );
  await resetData(migration);
  const ids = await createFixture(runtime);
  const found = await runtime.scoringForm.findUnique({ where: { id: ids.form } });
  assert.equal(found?.assignmentId, ids.assignment);
});

test("runtime role cannot mutate protected records or truncate protected tables", async () => {
  assert.ok(runtime);
  assert.ok(migration);
  await resetData(migration);
  const ids = await createFixture(runtime);
  const submission = await runtime.finalSubmission.create({
    data: {
      formId: ids.form,
      configurationId: ids.configuration,
      idempotencyKey: "runtime-hardening",
    },
  });
  await runtime.criterionSnapshot.create({
    data: {
      finalSubmissionId: submission.id,
      criterionId: ids.criterion,
      sectionKeySnapshot: "ENTERTAINMENT",
      sectionNameSnapshot: "Entertainment",
      criterionKeySnapshot: "RUNTIME_CRITERION",
      criterionNameSnapshot: "Runtime Criterion",
      displayOrderSnapshot: 1,
      requiredSnapshot: true,
      submittedValue: 0.8,
    },
  });
  const correction = await runtime.scoreCorrection.create({
    data: {
      finalSubmissionId: submission.id,
      criterionId: ids.criterion,
      sequence: 1,
      effectiveResultVersion: 1,
      previousValue: 0.8,
      newValue: 0.6,
      effectiveBefore: 0.8,
      effectiveAfter: 0.6,
      reason: "Runtime protection test",
      actorId: ids.admin,
    },
  });
  const audit = await runtime.auditEvent.create({
    data: {
      actorId: ids.admin,
      eventType: "RUNTIME_PROTECTION_TEST",
      outcome: "SUCCESS",
    },
  });

  await assert.rejects(runtime.finalSubmission.update({
    where: { id: submission.id },
    data: { isImmutable: false },
  }));
  await assert.rejects(runtime.finalSubmission.delete({ where: { id: submission.id } }));
  await assert.rejects(runtime.criterionSnapshot.updateMany({
    where: { finalSubmissionId: submission.id },
    data: { submittedValue: 0.2 },
  }));
  await assert.rejects(runtime.scoreCorrection.update({
    where: { id: correction.id },
    data: { reason: "Changed" },
  }));
  await assert.rejects(runtime.auditEvent.update({
    where: { id: audit.id },
    data: { outcome: "CHANGED" },
  }));
  await assert.rejects(
    runtime.$executeRawUnsafe(`TRUNCATE TABLE "FinalSubmission" CASCADE`),
  );
  await assert.rejects(
    runtime.$executeRawUnsafe(`TRUNCATE TABLE "AuditEvent"`),
  );
});

test("runtime role cannot remove protections or alter schema objects", async () => {
  assert.ok(runtime);
  assert.ok(migration);
  await assert.rejects(runtime.$executeRawUnsafe(
    `DROP TRIGGER "FinalSubmission_immutable" ON "FinalSubmission"`,
  ));
  await assert.rejects(runtime.$executeRawUnsafe(
    `ALTER TABLE "FinalSubmission" DISABLE TRIGGER "FinalSubmission_immutable"`,
  ));
  await assert.rejects(runtime.$executeRawUnsafe(
    `ALTER TABLE "Team" ADD COLUMN "__runtime_forbidden" text`,
  ));
  await assert.rejects(runtime.$executeRawUnsafe(
    `DROP TABLE "Team"`,
  ));
  await assert.rejects(runtime.$executeRawUnsafe(
    `CREATE TABLE "__runtime_forbidden" (id integer PRIMARY KEY)`,
  ));
});

test("migration role can authorize and roll back schema migrations", async () => {
  assert.ok(runtime);
  assert.ok(migration);
  await migration.$executeRawUnsafe(
    `ALTER TABLE "Team" ADD COLUMN "__phase33_migration_test" text`,
  );
  await migration.$executeRawUnsafe(
    `ALTER TABLE "Team" DROP COLUMN "__phase33_migration_test"`,
  );
  await migration.$executeRawUnsafe(
    `CREATE TABLE IF NOT EXISTS "__phase33_migration_test" (id integer PRIMARY KEY)`,
  );
  await migration.$executeRawUnsafe(
    `DROP TABLE "__phase33_migration_test"`,
  );
  assert.equal(
    (await migration.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`) [0]?.current_user,
    "gym_app_migration",
  );
});
