# Phase 3 Implementation Report

## Scope

Phase 3 implements the approved persistence foundation only. It does not
implement authentication workflows, RBAC enforcement, scoring calculations,
team-selection policy, UI behavior, offline persistence, or application
business workflows.

## Implemented Entities

The initial Prisma schema implements:

- `User` with three approved roles and account status.
- `Competition` without invented competition lifecycle states.
- `Team` with required information, display number, performance order, and
  active/inactive status.
- `JudgeAssignment` with competition, judge, optional judge number, and
  active/inactive status.
- `Session` with server-side status, activity, token hash reference, and
  invalidation metadata.
- `ScoringConfiguration`, `ScoringSection`, and `ScoringCriterion` as a
  versionable structure.
- `ScoringForm` with `NOT_STARTED`, `IN_PROGRESS`, and `COMPLETED` statuses,
  form identity, and optimistic revision.
- `DraftCriterionValue` for acknowledged current server draft values.
- `FinalSubmission` with immutable-flag semantics and idempotency key.
- `CriterionSnapshot` for immutable submitted configuration and value context.
- `ScoreCorrection` with server sequence and effective-result version fields.
- `EffectiveCriterionValue` as a persisted effective-value projection seed.
- `AuditEvent` as an append-only application event entity.

`Processing` and `Rejected` are not Prisma lifecycle states. They are
technical/API outcomes only.

## Database Relationships

- User to JudgeAssignment: one to many.
- Competition to Team, JudgeAssignment, configuration, form, and audit event:
  one to many.
- JudgeAssignment to ScoringForm: one to many.
- Competition, Team, and JudgeAssignment to ScoringForm: stable form ownership.
- ScoringForm to FinalSubmission: optional and at most one.
- FinalSubmission to CriterionSnapshot, ScoreCorrection, and
  EffectiveCriterionValue: one to many.
- ScoringConfiguration to sections and criteria: one to many.
- ScoringSection to ScoringCriterion: one to many.
- AuditEvent actor and competition references are optional to preserve
  traceability where an actor or competition is unavailable.

## Constraints

The schema and initial migration include:

- UUID primary keys.
- Required foreign-key fields and referential integrity.
- Restrict semantics for business records and cascading semantics for drafts
  and configuration children.
- Approved role and account enums.
- Team and judge assignment active/inactive status.
- Unique JudgeAssignment by competition and judge.
- Unique Team performance order by competition.
- Unique ScoringForm identity by competition, team, and judge assignment.
- Unique current draft value by form and criterion.
- One unique FinalSubmission per ScoringForm.
- Idempotency uniqueness by form and idempotency key.
- Unique CriterionSnapshot by final submission and criterion.
- Unique ScoreCorrection sequence and effective-value version context.
- Unique EffectiveCriterionValue version by submission and criterion.
- Partial unique active-session index for one active session per user.
- Approved score scale checks for draft, snapshot, correction, and effective
  criterion values.

Display-number uniqueness is intentionally not imposed. Internal IDs remain
authoritative until judge-number and team-number scope are approved.

## Package Boundaries

- `packages/domain` contains domain-neutral entities and repository interfaces.
- `packages/database` owns Prisma and contains Prisma repository adapters.
- `apps/api` owns NestJS provider wiring and connects/disconnects the shared
  Prisma database instance; it does not implement domain rules.
- `apps/web` has no Prisma or database implementation dependency.

## Migration Details

The initial migration is:

`packages/database/prisma/migrations/20261228000000_phase_3_persistence_foundation/migration.sql`

It creates the PostgreSQL enums, tables, foreign keys, indexes, partial active-
session uniqueness, approved score-scale checks, and required unique keys.
The migration lock is PostgreSQL.

Prisma schema validation and a migration diff from an empty schema were both
executed successfully. A live migration deployment was not executed because
this phase did not start or require a local PostgreSQL instance.

## Tests and Verification

Passing verification:

- `pnpm install`
- `pnpm db:generate`
- `pnpm --filter @repo/database db:validate`
- `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`
- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm build`

Minimal persistence tests verify:

- the approved role set;
- confirmed migration uniqueness and score-scale constraints;
- absence of an invented competition lifecycle enum.

## Deferred Entities and Policies

Deferred by D-01/D-02:

- final criterion names and 24-criterion distribution;
- scoring formula, precision, and rounding;
- effective total calculation.

Deferred by D-03:

- strict sequential versus free team-selection workflow.

Deferred by D-04/D-05:

- no correction authorization or Secretary correction-history access behavior
  is implemented; Administrator-only correction remains the approved baseline.

Deferred by D-06:

- competition deletion and archival.

Deferred by D-07/D-08:

- session timeout values, failed-login thresholds, and lockout duration.

Deferred by D-09:

- audit retention and archival.

Deferred by D-10:

- backup, RTO/RPO, and pending-submission recovery.

Deferred by D-11:

- offline draft persistence and device/account-switching policy.

Additional unresolved constraints:

- judge-number uniqueness scope;
- team-number uniqueness scope;
- draft history retention;
- export reproducibility and historical export snapshot retention.

## Remaining Blockers

Application workflows must wait for stakeholder decisions that affect:

- D-01 criterion distribution;
- D-02 formula and precision;
- D-03 team-order enforcement;
- D-05 Secretary correction-history visibility;
- D-06 competition retention;
- D-07 through D-11 operational and synchronization policies;
- judge/team display-number scope;
- draft history and export reproducibility policy.
