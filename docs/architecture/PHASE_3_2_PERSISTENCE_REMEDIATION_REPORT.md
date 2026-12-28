# Phase 3.2 Persistence Integrity Remediation Report

## 1. Executive Summary

Recommendation: **Approved with Conditions**

All P0 findings and P1 findings documented in
`PHASE_3_1_PERSISTENCE_REVIEW.md` have implementations backed by actual
PostgreSQL integration tests.

The remaining condition is operational: database immutability and append-only
guarantees currently rely on PostgreSQL triggers. A sufficiently privileged
database role or maintenance operation can bypass application-level guarantees
and triggers do not protect `TRUNCATE`. Production database roles and privileges
must enforce the documented operational boundary before production use.
No product decisions or application workflows were added.

## 2. Findings and Resolution

### P0-01 — Draft concurrency

Resolved.

`saveAcknowledgedDraft` now uses a transaction and a conditional
`ScoringForm.updateMany` on both `revision` and
`status <> COMPLETED`. Draft values and revision changes are written in the same
transaction.

The concurrent test starts two requests at revision zero and verifies exactly
one succeeds and one is rejected.

### P0-02 — Final submission and snapshot immutability

Resolved at the database level with PostgreSQL triggers.

Before-update and before-delete triggers reject direct mutations of:

- `FinalSubmission`
- `CriterionSnapshot`

The `isImmutable` flag is no longer the only protection. Direct Prisma and SQL
mutation tests verify rejection.

Limitations:

- Triggers enforce normal DML for this database role.
- Superuser or trigger-owner administrative operations may bypass or remove
  trigger protection.
- `TRUNCATE` is a maintenance operation and bypasses row triggers.
- This migration does not replace database privilege hardening.

### P0-03 — Correction and audit append-only protection

Resolved at the database level.

Before-update and before-delete triggers reject direct mutations of:

- `ScoreCorrection`
- `AuditEvent`

The migration adds a non-whitespace correction reason constraint. Direct Prisma
tests verify blank reasons and direct update/delete operations are rejected.

### P1-01 — Final submission validation

Resolved in the submission transaction.

The transaction now verifies:

- form status is `IN_PROGRESS`;
- form assignment matches the supplied assignment;
- assignment belongs to the same competition and supplied judge;
- form revision equals the expected revision;
- active configuration belongs to the form competition;
- exactly all active required criterion snapshots are supplied;
- snapshot criterion IDs are valid for the configuration;
- snapshot section, name, order, required flag, and criterion identity match
  the active configuration;
- submitted values use the approved scale.

The final submission, snapshots, and form completion remain in one transaction.

### P1-02 — Transaction-safe idempotency

Resolved.

The form row is locked before final-submission reconciliation. If a submission
already exists:

- the same idempotency key returns the existing submission;
- a different idempotency key is explicitly rejected as conflicting.

Concurrent identical calls are serialized by the form row lock and both receive
the same existing submission. Concurrent test evidence confirms this behavior.

### P1-03 — Atomic correction

Resolved.

Correction append now serializes on the final-submission row and performs one
transaction for:

1. latest effective-value verification;
2. server-assigned correction sequence;
3. server-assigned effective-result version;
4. effective current-row deactivation;
5. new effective criterion row creation;
6. correction creation;
7. audit event creation.

Concurrent corrections are serialized. One succeeds and the other rejects when
it observes a changed latest effective value.

### P1-04 — Unambiguous effective result

Resolved.

The `EffectiveCriterionValue.isCurrent` field is added and a partial unique
PostgreSQL index permits only one current row per final submission and
criterion.

`listEffectiveValues` now filters `isCurrent = true`, so callers receive only
the current effective values.

### P1-05 — Atomic session replacement

Resolved.

Session replacement locks the User row, revokes existing active sessions,
creates the replacement active session, and commits atomically.

The existing partial unique active-session index remains a database safeguard.
Concurrent test evidence confirms exactly one active session remains.

## 3. Exact Files Changed

- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20261228010000_phase_3_2_persistence_integrity/migration.sql`
- `packages/domain/src/index.ts`
- `packages/database/src/PrismaRepositories.ts`
- `packages/database/src/PrismaDatabase.ts`
- `packages/database/src/index.ts`
- `packages/database/src/PersistenceRemediation.integration.test.ts`
- `packages/database/src/PrismaPersistence.test.ts`
- `turbo.json`
- `docs/architecture/PHASE_3_2_PERSISTENCE_REMEDIATION_REPORT.md`

## 4. Database Protection Strategy

The remediation uses two independent PostgreSQL mechanisms:

1. **Before-update/before-delete triggers** for mutation and append-only
   protection.
2. **Unique constraints and partial unique indexes** for identity, revision,
   idempotency, active-session, effective-current, and correction sequencing
   invariants.

The trigger strategy is intentionally narrow:

- It rejects direct UPDATE and DELETE DML.
- It does not depend on repository interfaces.
- It does not implement authentication or authorization.
- It does not protect against privileged database maintenance, trigger removal,
  or `TRUNCATE`.
- Production database-role restrictions remain a required operational hardening
  step.

## 5. Tests Added and Results

The database test suite contains unit and PostgreSQL integration coverage.

Passing tests:

- concurrent draft updates: exactly one request succeeds;
- direct FinalSubmission update/delete rejection;
- direct CriterionSnapshot update/delete rejection;
- direct ScoreCorrection update/delete rejection;
- direct AuditEvent update/delete rejection;
- blank correction reason rejection;
- final submission NOT_STARTED rejection;
- wrong judge ownership rejection;
- concurrent identical submission reconciliation;
- conflicting idempotency-key rejection;
- concurrent correction serialization;
- correction rollback with no partial correction/effective/audit writes;
- concurrent session replacement with exactly one active session;
- approved role unit test;
- migration constraint unit tests;
- no invented competition lifecycle test.

Actual workspace result: `11` tests passed, `0` failed.

## 6. Migration Changes and Deployment

Added migration:

`packages/database/prisma/migrations/20261228010000_phase_3_2_persistence_integrity/migration.sql`

The migration adds:

- `isCurrent` to `EffectiveCriterionValue`;
- a partial unique index for one current effective criterion value;
- a non-blank correction reason check;
- FinalSubmission and CriterionSnapshot mutation triggers;
- ScoreCorrection and AuditEvent append-only triggers.

Deployment evidence:

- Cleaned the public schema.
- Deployed both migrations with `pnpm --filter @repo/database db:deploy`.
- Both migration names applied successfully.
- A subsequent deploy reported no pending migrations.
- Prisma schema validation passed.

## 7. Remaining Limitations and Risks

- PostgreSQL trigger protection is not a substitute for restricted database
  roles or privileged-production-user controls.
- D-04 remains baseline Administrator-only policy. The correction repository
  records an actor but does not enforce Administrator role at this persistence
  stage.
- The repository does not implement authentication or session authorization
  validation. P1 submission ownership context is validated structurally, but
  application authorization is deferred.
- Draft history is still current-state only; D-11 and draft-retention policy
  remain unresolved.
- Team reordering remains technically constrained and was not given a product
  workflow.
- Effective totals remain blocked by D-02.
- Export snapshots and reproducibility remain blocked by stakeholder policy.

## 8. Verification Results

Passed:

- `pnpm install`
- `pnpm db:generate`
- Prisma schema validation
- Clean PostgreSQL migration deployment
- Migration status with no pending migrations
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test` with PostgreSQL integration coverage
- `pnpm build`

The direct database test command also passed all `11` database package tests.

## 9. Requirement Traceability

| Requirement | Result |
| --- | --- |
| SCORE-06 — completed form immutability | FinalSubmission and snapshots are protected by PostgreSQL triggers; integration tests prove direct mutations are rejected. |
| SCORE-07 — idempotent final submission | Form lock, unique submission, and key reconciliation pass concurrent and conflicting-key tests. |
| SCORE-08 — stale draft updates rejected | Conditional revision update and concurrent test prove only one revision zero update succeeds. |
| CORR-02 — correction metadata | Sequence, effective version, actor, timestamp, reason, previous/new values, and correlation fields are persisted transactionally. Blank reason is rejected. |
| CORR-03 — original traceability | Snapshot history remains immutable; correction records are append-only. Direct mutation tests verify protection. |
| SEC-01 — sensitive activity audit | Correction and audit writes occur in the same transaction. |
| SEC-02 — audit log protection | AuditEvent update/delete triggers reject direct mutations. |
| SYNC-01 — server-authoritative persistence | Revision guard, idempotency reconciliation, and server-serialized correction/session operations now provide concrete database behavior. |

## 10. Final Recommendation

**Approved with Conditions**

The P0 and P1 persistence findings are resolved and demonstrated by direct
PostgreSQL integration tests. Application workflows may proceed only after
reviewed database-role hardening and application authorization decisions.
