# Phase 3.1 Persistence Foundation Review

## 1. Executive Summary

Recommendation: **Rejected**

The Phase 3 migration deploys successfully and provides several useful
PostgreSQL integrity constraints. However, the implementation does not provide
the immutability or append-only guarantees described as persistence
requirements. It also contains a confirmed concurrent draft-revision race and
allows the submission repository to submit a form that is not in the approved
`IN_PROGRESS` state.

The implementation should not proceed to application workflows until the P0
findings are addressed.

## 2. Files Inspected

- `packages/database/prisma/schema.prisma`
- `packages/database/prisma/migrations/20261228000000_phase_3_persistence_foundation/migration.sql`
- `packages/database/prisma/migrations/migration_lock.toml`
- `packages/domain/src/index.ts`
- `packages/database/src/PrismaDatabase.ts`
- `packages/database/src/PrismaRepositories.ts`
- `packages/database/src/PrismaPersistence.test.ts`
- `packages/database/src/index.ts`
- `apps/api/src/database/database.module.ts`
- `docs/architecture/PHASE_3_IMPLEMENTATION_REPORT.md`
- `docs/architecture/DOMAIN_LIFECYCLES.md`
- `docs/architecture/P0_GAP_RESOLUTION.md`
- `docs/architecture/DOMAIN_MODEL.md`
- `docs/architecture/DOMAIN_BOUNDARIES.md`
- `docs/architecture/DOMAIN_DECISION_MAPPING.md`
- `docs/architecture/DOMAIN_MODEL_VALIDATION.md`
- `docs/architecture/FINAL_ARCHITECTURE_REVIEW.md`
- `docs/PRD_EN.md`
- `docs/Security_and_Anti-Collusion_Requirements_EN.md`
- `docs/Requirements_Traceability_Matrix_EN.md`

## 3. Verified Guarantees

The following behavior was confirmed from source, deployed migration metadata,
or direct PostgreSQL inspection:

- PostgreSQL migration deployment succeeded on a clean project PostgreSQL
  instance.
- Prisma reported the initial migration as applied.
- Primary keys, foreign keys, required columns, and the reviewed unique
  constraints exist after deployment.
- The active-session partial unique index prevents two rows with
  `status = 'ACTIVE'` for the same `userId`.
- The Team performance-order constraint is enforced per competition.
- Draft, snapshot, correction, and effective-value score-scale checks enforce
  the approved values.
- Final submission uniqueness is enforced by both
  `UNIQUE(formId, idempotencyKey)` and `UNIQUE(formId)`.
- Correction sequence uniqueness is enforced per final submission:
  `UNIQUE(finalSubmissionId, sequence)`.
- Effective criterion version uniqueness is enforced per submission,
  criterion, and version.
- Final submission, snapshot, draft values, correction, and effective-value
  writes are in foreign-key-reachable entities; `ON DELETE RESTRICT` prevents
  ordinary deletion of some referenced business records.

These constraints do not prove immutability or append-only behavior.

## 4. P0/P1/P2 Findings

### P0-01 — Draft concurrent-update race

**Location:** `packages/database/src/PrismaRepositories.ts:380-415`

`saveAcknowledgedDraft` validates `form.revision === expectedRevision` and
opens a transaction, but it does not lock or condition the form update on the
revision. Under concurrent transactions in PostgreSQL Read Committed isolation,
two requests for revision 0 can both pass the read check.

The subsequent update contains only `where: { id: formId }`, so the losing
transaction can update the revision and acknowledged draft values after another
concurrent update. It also omits a database-level revision guard.

**Impact:** stale writes can overwrite newer server values or acknowledge
conflicting revisions, violating stale-update protection.

**Required fix:** lock the form row or perform a conditional update
`WHERE id = formId AND revision = expectedRevision AND status <> COMPLETED`,
checking exactly one updated row, and perform all draft-value writes in the
same transaction.

### P0-02 — FinalSubmission and CriterionSnapshot are mutable

**Locations:** `packages/database/src/PrismaRepositories.ts:456-503`,
`packages/database/prisma/schema.prisma:191-224`,
`packages/database/prisma/migrations/20261228000000_phase_3_persistence_foundation/migration.sql:130-155`

There is no repository method that mutates these records, but immutability is
not enforced. The public `PrismaDatabase.client` is exposed in
`packages/database/src/PrismaDatabase.ts:3-12`, and NestJS exports it through
the database module. Direct Prisma operations can update or delete both records
subject to foreign keys.

Direct PostgreSQL verification successfully changed
`FinalSubmission.isImmutable` from `true` to `false` and changed a submitted
criterion snapshot value.

**Impact:** the `isImmutable` column is descriptive only. SCORE-06 and
CORR-03 cannot be guaranteed.

**Required fix:** enforce database mutation protection for FinalSubmission and
CriterionSnapshot, for example through PostgreSQL row trigger checks, restricted
database role privileges, or a separate insert-only persistence role. Repository
scope alone is insufficient.

### P0-03 — ScoreCorrection and AuditEvent are not append-only

**Locations:** `packages/database/src/PrismaRepositories.ts:531-568`,
`packages/database/src/PrismaRepositories.ts:589-669`,
`packages/database/prisma/migrations/20261228000000_phase_3_persistence_foundation/migration.sql:157-182`,
`migration.sql:204-231`

The repository interfaces expose create/read operations but no update/delete
methods. However, the Prisma client is public and the database has no triggers
or privileges preventing updates/deletes.

Direct PostgreSQL verification successfully deleted a correction and an audit
event. An empty correction reason was also accepted because `reason` is
`NOT NULL` but has no non-empty check.

**Impact:** CORR-02/CORR-03 and SEC-01/SEC-02 are not enforced as database
guarantees. The public Prisma client permits a bypass of repository intent.

**Required fix:** add database append-only protection, restrict normal
persistence/database roles from update/delete, and enforce a mandatory
non-whitespace correction reason.

### P1-01 — Submission adapter does not require IN_PROGRESS

**Location:** `packages/database/src/PrismaRepositories.ts:463-493`

The final submission transaction accepts either `NOT_STARTED` or `IN_PROGRESS`
because it rejects only `COMPLETED`. It does not verify the active session,
judge ownership, draft completeness, exact current revision, configuration
mapping, or permitted score values.

The `SCORE-06/SCORE-07` application invariants are therefore not enforced in
the current persistence implementation.

**Impact:** the persistence API can represent a final submission from a form
that has never reached the acknowledged in-progress state.

**Required fix:** require `IN_PROGRESS`, expected ownership/revision context,
complete required snapshots, and exact configuration/value validation in the
business transaction.

### P1-02 — Idempotency reconciliation is incomplete

**Locations:** `packages/database/src/PrismaRepositories.ts:456-503`

The repository can look up a submission by idempotency key, but `save` does not
use that lookup to resolve an existing identical request. Concurrent identical
requests can race: one transaction creates the submission and the other receives
a uniqueness failure rather than the existing result.

The form-level unique key prevents duplicate final submission rows, but it does
not by itself provide an acknowledged duplicate response.

**Impact:** SYNC-01/SCORE-07 duplicate/retry behavior is only partially
implemented.

**Required fix:** implement transaction-level idempotency resolution that
returns the existing identical submission or creates it, and detect conflicting
identical-form/different-key requests explicitly.

### P1-03 — Correction and effective-result/audit writes are not atomic

**Locations:** `packages/database/src/PrismaRepositories.ts:531-568`,
`PrismaRepositories.ts:570-583`,
`PrismaRepositories.ts:589-669`

Correction creation is a standalone `create`.

There is no repository method that atomically:

1. verifies the latest effective value;
2. assigns a correction sequence;
3. creates the correction record;
4. creates or updates the effective criterion projection;
5. creates the audit event.

The effective-value API only appends or reads versioned rows; there is no
transaction or conflict check for latest effective state.

**Impact:** a partial-failure scenario could leave a correction without an
effective result or audit event, or vice versa.

**Required fix:** implement one database transaction for correction, effective
value, and audit event creation, with serialized latest-value verification and
server-assigned sequence.

### P1-04 — Effective-result projection lacks a current-value guarantee

**Location:** `packages/database/src/PrismaRepositories.ts:570-583`

`EffectiveCriterionValue` stores historical versions and `listEffectiveValues`
returns all rows ordered by criterion and descending version. Callers must filter
versions themselves and no database constraint identifies one current row.

**Impact:** inconsistent read paths may combine or interpret multiple effective
versions.

**Required fix:** add an explicit latest-version read model or a uniqueness
constraint that models current state unambiguously, and only use approved
transactional update semantics.

### P1-05 — Session replacement is not atomic

**Location:** `packages/database/src/PrismaRepositories.ts:278-315`

The partial active-session index prevents a second active row, but `save` only
creates or updates the supplied session and does not atomically revoke the prior
active session. The separate `invalidateActiveForUser` operation does not form a
single replacement transaction.

**Impact:** session replacement may fail on the uniqueness constraint instead
of completing atomically.

**Required fix:** perform session replacement and invalidation in one
transaction, using the partial unique constraint as a final database safeguard.

### P2-01 — Team performance-order constraint complicates swaps

**Locations:** migration: `Team_competition_order_key`,
`PrismaRepositories.ts:164-176`

Direct PostgreSQL verification confirmed that updating one team to the other
team's position fails with the unique constraint.

This is a technical constraint, not a business-workflow defect:

- Reorder via a transaction using temporary out-of-range values.
- Use a deferrable unique constraint and defer checks until transaction commit,
  with complete reordering in the same transaction.
- Use sequence gaps or a rank table if approved by future team-order policy.

The deferred constraint and application workflow options have trade-offs for
concurrency and transaction size. D-03 is not being resolved here.

### P2-02 — Role and authorization guarantees remain application-only

The database contains role values, but no database role, policy, or
authorization constraint ensures the correction actor is an Administrator.
This is consistent with D-04: only exceptions or delegation require stakeholder
approval. D-04 baseline Administrator-only authorization must still be enforced
by application services before future correction workflows.

### P2-03 — Audit target team relation is textual

`AuditEvent.teamId` is `TEXT` and has no foreign key. This preserves
flexibility but is weaker than other entity references and does not provide
referential integrity for team targets.

## 5. Migration Execution Results

The project PostgreSQL container was started and migration deployment was
performed with Prisma.

Successful results:

- `docker compose up -d postgres` succeeded.
- Prisma migration deployment applied
  `20261228000000_phase_3_persistence_foundation`.
- `pnpm --filter @repo/database db:deploy` subsequently reported no pending
  migrations.
- `_prisma_migrations` recorded the migration as finished with no migration logs.
- All 15 application tables plus `_prisma_migrations` were present.
- PostgreSQL constraint and index catalogs matched the migration definitions.

Migration execution is therefore confirmed, not merely schema-validation or
migration-diff evidence.

Direct verification results:

- Two active sessions for one user were rejected by
  `Session_one_active_per_user`.
- A direct Team position swap was rejected by
  `Team_competition_order_key`.
- Direct updates to `isImmutable` and submitted snapshot values succeeded.
- Direct deletion of a correction and audit event succeeded.
- An empty correction reason was accepted because only `NOT NULL` is enforced.

## 6. Transaction and Concurrency Findings

### Final Submission

The final-submission repository uses a Prisma interactive transaction for:

- reading the form;
- creating the final submission;
- creating snapshots;
- marking the form `COMPLETED`.

This prevents snapshot/form partial writes inside this one operation. It does
not validate the state or required values sufficiently and does not reconcile
concurrent or retrying identical submissions.

### Draft Revision

The draft operation uses a transaction, but not a row-lock or revision-guarded
update. This is a confirmed stale-write race.

### Correction

Correction creation is not in a transaction with effective-result or audit
updates, and no effective-update/audit transaction is implemented. Partial
failure scenarios are possible once application workflows use these APIs.

### Audit

Audit append is a standalone insert. It is not atomically coupled to the
business operation it describes.

### Session

Session invalidation is standalone. Replacement should be a transaction and
should rely on the partial unique index as the final integrity safeguard.

## 7. Requirements Traceability

| Requirement | Result |
| --- | --- |
| SCORE-06 — completed form immutable to judge | Partially modeled. Database and repository do not prevent direct updates/deletes. |
| SCORE-07 — final submission idempotent and duplicate-safe | Form/idempotency uniqueness exists. Retry reconciliation and concurrency response behavior are incomplete. |
| SCORE-08 — stale draft updates rejected | Sequential stale checks exist, but concurrent revision updates can race. |
| CORR-02 — correction metadata and mandatory reason | Metadata fields exist and reason is required by `NOT NULL`, but empty reasons and database append-only protections are missing. |
| CORR-03 — original submission and history traceable | Snapshot and correction rows exist. Neither is protected from direct mutation/deletion. |
| SEC-01 — sensitive activities audited | Audit entity and append API exist. No atomic coupling to business operations is implemented. |
| SEC-02 — audit logs protected | Append-only repository intent exists, but PostgreSQL and application database roles do not prevent update/delete. |
| SYNC-01 — central server-authoritative data | Central relational persistence exists, but concurrency/idempotency guarantees are incomplete. |
| D-04 — Administrator-only correction baseline | No role enforcement was added, which is appropriate for persistence foundation. Future workflows must enforce it. |

## 8. Required Fixes

Before Phase 4:

1. Add revision-guarded or row-locking draft updates.
2. Add database immutability protection for FinalSubmission and
   CriterionSnapshot.
3. Add database append-only protection for ScoreCorrection and AuditEvent.
4. Restrict direct Prisma/database mutation access outside the intended
   persistence role.
5. Add a non-empty correction reason constraint.
6. Require `IN_PROGRESS` and approved snapshot completeness in final submission
   logic.
7. Implement transaction-level idempotency reconciliation.
8. Implement atomic correction/effective/audit transactions.
9. Define a current effective-value read model without caller-side version
   ambiguity.
10. Implement atomic session replacement.

No stakeholder decision or unresolved business policy needs to be invented to
complete these fixes.

## 9. Final Recommendation

**Rejected for Phase 4 readiness.**

Approve only after P0 findings are fixed and the P1 transaction, idempotency,
and effective-result risks are resolved. P2 team ordering and audit target
integrity should be tracked without inventing D-03 or other product policy.
