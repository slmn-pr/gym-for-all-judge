import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { APPLICATION_ROLES } from "@repo/domain";

test("approved application roles are represented exactly once", () => {
  assert.deepEqual(APPLICATION_ROLES, [
    "JUDGE",
    "COMPETITION_SECRETARY",
    "ADMINISTRATOR",
  ]);
});

test("initial migration contains confirmed integrity constraints", async () => {
  const migration = await readFile(
    "prisma/migrations/20261228000000_phase_3_persistence_foundation/migration.sql",
    "utf8",
  );

  assert.match(migration, /UNIQUE \("competitionId", "teamId", "assignmentId"\)/);
  assert.match(migration, /UNIQUE \("competitionId", "judgeId"\)/);
  assert.match(migration, /UNIQUE \("finalSubmissionId", "sequence"\)/);
  assert.match(migration, /UNIQUE INDEX "Session_one_active_per_user"/);
  assert.match(migration, /"value" IN \(0, 0\.2, 0\.4, 0\.6, 0\.8, 1\)/);
});

test("Prisma schema declares no competition lifecycle enum", async () => {
  const schema = await readFile("prisma/schema.prisma", "utf8");

  assert.doesNotMatch(schema, /CompetitionStatus|CompetitionLifecycle|Planning|Archived|Cancelled/);
});

test("Phase 5 schema pinning and idempotency fields are declared", async () => {
  const schema = await readFile("prisma/schema.prisma", "utf8");
  const migration = await readFile(
    "prisma/migrations/20261229000000_phase_5_backend_completion/migration.sql",
    "utf8",
  );

  assert.match(schema, /configurationId\s+String\s+@db\.Uuid/);
  assert.match(schema, /requestFingerprint\s+String/);
  assert.match(migration, /ADD COLUMN "configurationId" UUID/);
  assert.match(migration, /ALTER COLUMN "configurationId" SET NOT NULL/);
  assert.match(migration, /ADD COLUMN "requestFingerprint" TEXT/);
});
