# Domain Boundaries

## Purpose

This document defines aggregate boundaries, repository responsibilities,
application operations, API contract categories, and package dependencies.
It is a design artifact and does not change source code.

## Architectural Rules

- `packages/domain` is independent of Prisma, NestJS, React, HTTP, Socket.IO,
  and infrastructure concerns.
- `packages/contracts` contains framework-neutral API and shared data contracts.
- `packages/database` owns persistence implementation and exposes abstractions
  to the backend.
- `apps/api` owns application services, HTTP authorization, transactions,
  security, and server-enforced invariants.
- `apps/web` depends on contracts and UI packages only. It must not depend on
  database implementation or backend domain implementation.
- `packages/ui` may contain reusable visual components with no database or API
  behavior.
- `packages/config` provides shared development configuration only.

References: architecture constraints and `PRD_EN.md` sections 11-15.

## Package Dependency Direction

```mermaid
flowchart LR
  WEB[apps/web]
  API[apps/api]
  CONTRACTS[packages/contracts]
  DOMAIN[packages/domain]
  DATABASE[packages/database]
  UI[packages/ui]
  CONFIG[packages/config]

  WEB --> CONTRACTS
  WEB --> UI
  API --> CONTRACTS
  API --> DOMAIN
  API --> DATABASE
  DATABASE -. persistence implementations .-> DOMAIN
  CONTRACTS -. no domain implementation dependency .-> DOMAIN
  CONFIG -. tooling only .-> WEB
  CONFIG -. tooling only .-> API
```

The dashed persistence relationship means `packages/database` implements
interfaces exposed or required by backend application logic. It must not
export Prisma types to frontend consumers or make `packages/domain` depend on
Prisma.

## Aggregate Boundaries

### Competition Aggregate

**Root:** Competition

**Includes:** team references, judge assignments, competition configuration
references.

**Recommended boundary reason:** Administrator manages competition setup and
official team order. It must not own a judge's submitted score history.

**Avoid crossing:** team performance order updates must reference the
aggregate and create audit events, but score form updates must not be owned by
Competition.

### Team Aggregate

**Root:** Team

**Includes:** team identity, contact information, performance theme, and
performance order.

**Recommended boundary reason:** team setup and order can be changed by
Administrator operations independently from individual scoring forms.

### ScoringForm Aggregate

**Root:** ScoringForm

**Includes:** draft values, revision, form state, final-submission reference,
and invariant validation results.

**Recommended boundary reason:** draft and final submission rules require
transactional ownership and concurrency integrity.

**Commands:**

- OpenForm;
- SaveDraft;
- SubmitFinal;
- GetOwnFormState;
- ReconcileSubmission.

**Invariants:**

- stable judge/team/competition identity;
- authenticated owner;
- valid form state;
- permitted score values;
- complete required criteria;
- idempotent final submission;
- no judge update after completion;
- no stale revision overwrite.

The aggregate or a directly adjacent transaction owns a server revision value.
Each acknowledged draft update atomically verifies the form state and expected
revision. Final submission creates immutable criterion snapshots and a unique
accepted submission in the same transaction.

The exact formula and precision are intentionally not implemented.

### ScoreCorrection Aggregate

**Root:** ScoreCorrection

**Includes:** corrected field context and immutable previous/new value data.

**Recommended boundary reason:** every correction must be validated as an
explicit Administrator operation and preserve history.

**Commands:**

- CorrectSubmittedScore;
- GetCorrectionHistory;
- GetEffectiveResult.

Corrections should reference the immutable final submission and not replace it.
Corrections are ordered by a server-assigned sequence and record
effective-before/effective-after values. Conflicting corrections must not
silently overwrite a newer effective value.

### Session Aggregate

**Root:** Session

**Includes:** session status, activity metadata, and invalidation data.

**Recommended boundary reason:** one-active-session and server revocation
rules require atomic session replacement and validation.

### Audit Aggregate or Append-Only Store

**Root:** AuditEvent

**Recommended boundary reason:** audit events are evidence and should not be
edited through ordinary aggregate operations.

AuditEvent may be owned by a dedicated application/audit module rather than
one of the business aggregates. Normal services create events only through a
trusted audit application service.

## Domain Services

### ScoringDomainService

**Operations:**

- validate criterion completeness;
- validate score values;
- compare revisions;
- apply approved final-submission rules;
- enforce judge form immutability.

The service must not implement D-02 formula or precision until approved.

### EffectiveResultService

**Operations:**

- compose original submission and correction history;
- produce current effective values;
- produce effective totals if the approved formula is supplied;
- expose projections according to role and data scope.

This is a read model and calculation policy boundary, not a source of
historical overwrite.

### TeamAvailabilityService

**Operations:**

- produce available team status;
- apply D-03 team-order policy after approval;
- provide a judge's status view.

No strict sequential rule or free-selection rule is final in this design.

### SessionService

**Operations:**

- replace active Judge sessions atomically;
- validate every authenticated request;
- invalidate logout, expiration, replacement, and account-deactivation states.

Session values and timeout policy are unresolved D-07.

### AuditService

**Operations:**

- create append-only events;
- include actor, action, target, outcome, and correlation identifiers;
- prevent exposure of credentials or session tokens;
- provide Administrator-only review operations.

### ExportService

**Operations:**

- build three authorized XLSX projections;
- sort teams in official performance order;
- use current effective values;
- enforce Secretary/Administrator scope;
- generate an export audit event.

## Domain-Neutral Repository Interfaces

The interfaces below are conceptual and do not define signatures or Prisma
methods.

### CompetitionRepository

- find by identifier;
- save competition changes;
- list authorized competitions;
- maintain team and judge assignment references.

### TeamRepository

- find team;
- list competition teams in official order;
- save team and order changes;
- record team-order audit context.

### JudgeAssignmentRepository

- find assignment;
- list assignments for competition;
- validate judge position/account state.

### ScoringFormRepository

- find stable form by judge, competition, and team;
- find form by idempotency reference;
- save acknowledged draft revision;
- atomically complete and lock a form;
- reject stale revisions.
- enforce unique form identity and one accepted final submission;
- create immutable criterion snapshots with the accepted configuration version.

### SubmissionRepository

- find final submission;
- save one immutable accepted submission;
- resolve repeated idempotent requests;
- preserve original values.

### CorrectionRepository

- find corrections for a submitted result;
- append immutable correction;
- compose effective values.
- enforce correction sequence and serialized effective-value updates.

### SessionRepository

- atomically replace active judge session;
- find active session;
- revoke/invalidate session;
- validate session for authenticated operation.

### AuditEventRepository

- append event;
- query authorized event history;
- prohibit normal edit/delete operations.

### ExportRepository or ExportProjection

- query approved export rows;
- preserve official team order;
- return current effective criterion and total values;
- prevent judge-to-judge data leakage.
- identify the scoring configuration and correction/effective-result versions
  used for one consistent export view.

## API Contract Requirements

### Contract Principles

Contracts must be framework-neutral and owned in `packages/contracts`.
They must describe data shapes, operation results, and authorized scope—not
Prisma models or HTTP/Nest implementation details.

They must include:

- stable identifiers;
- form lifecycle status;
- server-confirmed save status;
- submission processing/accepted/rejected status;
- synchronization reconciliation status;
- role-specific result projections;
- correction history where authorized;
- audit view results where authorized;
- export scope and result.

Judge-facing contracts must not include:

- another judge's scores;
- judge totals;
- aggregate/final competition results;
- session secrets;
- inactive/correlated confidential account data.

Secretary-facing contracts may include submitted criterion scores and totals
but must not accept score-mutation operations or correction operations.

Administrator-facing contracts may include:

- setup operations;
- correction operations;
- audit review;
- session monitoring;
- exports;
- effective results and original correction context.

### Required Operation Categories

#### Competition and Team

- create/update competition;
- update team;
- update official team order;
- list competitions and teams.

#### Judge and Session

- session status and validation;
- current judge form/state;
- own draft save;
- own final submission;
- reconciliation after network interruption.

#### Secretary

- team and form status;
- submitted effective results;
- exports;
- no mutation or correction operations.

#### Administrator

- account and JudgeAssignment management;
- active-session review;
- correction operations;
- audit review;
- exports.

#### Export

- full competition;
- team scope;
- judge scope;
- three required sheet projections.

### Response Requirements

The API must return explicit outcomes for:

- success;
- authorization failure;
- invalid state;
- invalid values;
- stale revision;
- duplicate or already completed submission;
- server reconciliation result;
- save acknowledgement;
- submission acknowledgement.

Error contracts must not disclose sensitive account or system details.

## Aggregate Interaction Rules

- Competition and Team repositories do not mutate ScoringForm values.
- ScoringForm owns draft/final workflow and revision invariants.
- Corrections reference an immutable submission and create new correction
  history.
- EffectiveResult is a projection of the original submission and corrections.
- AuditEvent is append-only evidence and not a mutable business aggregate.
- Export operations query read models and must not reconstruct or mutate scores.
- One domain operation should not directly depend on the UI or transport.

## API and Persistence Dependency Sequence

The recommended dependency flow is:

```text
HTTP/WebSocket adapter
  -> application service
  -> domain operation
  -> domain repository interface
  -> database adapter implementation
  -> PostgreSQL/Prisma
```

The frontend calls contracts through HTTP and does not receive Prisma types or
persistence objects.
