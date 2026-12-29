# Phase 5.0 - API and Persistence Design

**Document status:** API and persistence specification  
**Scope:** boundaries for future implementation; no endpoints or schema are implemented by this document  

## 1. Architecture Boundary

The package dependency direction remains:

- `apps/web` -> contracts and UI;
- `apps/api` -> contracts, domain, and database abstractions;
- `packages/database` -> persistence implementation of domain interfaces;
- `packages/domain` -> framework-neutral entities and policies;
- `packages/contracts` -> framework-neutral API shapes.

No API response may expose Prisma entities, session tokens, password data, or another Judge's confidential data.

## 2. Existing API and Authorization Foundation

Existing routes include authentication, health, competition/team reads, own form read, effective/submission reads, and correction-history read capability. Existing implementation details are described in the Phase 4 reports.

Future workflow routes must use:

- `SessionGuard`;
- deny-by-default role metadata;
- `AuthorizationPolicy`;
- `ResourceAuthorizationService`;
- server-derived `AuthPrincipal`;
- no client-provided role or Judge identity authority.

The role guard fix in Phase 4.3.1 is part of the baseline. Protected routes without role/public metadata must deny by default.

## 3. Proposed API Capability Categories

The following are proposed capability boundaries, not implemented route declarations.

### Competition and team administration

Proposed operations:

- create/update competition;
- create/update team;
- activate/deactivate team;
- update official team order;
- maintain Judge assignments.

Required role: Administrator.

Required audit: competition/team/order/assignment changes.

### Judge form operations

Proposed operations:

- open/reconcile form;
- read own form/draft state;
- save draft values;
- submit final.

Required role: Judge.

Required checks:

- authenticated active session;
- active account;
- active JudgeAssignment;
- form/competition/team/assignment ownership;
- lifecycle and revision checks;
- criterion/configuration validation.

### Secretary read operations

Proposed operations:

- list teams and judging status;
- read submitted effective/scoring detail;
- export approved XLSX reports.

Secretary may not save drafts, submit, correct, or read correction history in the baseline.

### Administrator result operations

Proposed operations:

- read submissions and effective values;
- create correction;
- read correction history;
- read audit records;
- export.

Correction requires a mandatory reason and valid Administrator principal.

### Audit

Audit review is Administrator-only in the baseline. Secretary and Judge audit reads are denied.

## 4. Proposed Resource Contracts

Framework-neutral response concepts must distinguish:

- Server-authoritative business lifecycle: `NotStarted`, `InProgress`, `Completed`;
- Client synchronization state: `PendingSync`;
- Technical request outcomes: `SubmissionProcessing`, `SubmissionFailed`.

Only server lifecycle states may determine the authoritative `Completed` status.
`PendingSync` is local UI/client state. `SubmissionProcessing` and `SubmissionFailed` describe the request transport/workflow only. None is persisted as ScoringForm status.

Draft acknowledgement responses must include:

- form ID;
- current acknowledged server revision;
- acknowledged criterion values;
- server saved timestamp;
- server form lifecycle.

Final reconciliation responses must include:

- immutable submission ID;
- form lifecycle;
- accepted state;
- submission timestamp;
- idempotency resolution outcome.

Judge responses must not include:

- another Judge's scores;
- judge totals while judging;
- aggregate/final results while judging;
- session tokens or audit internals.

## 5. Idempotency and Concurrency Contracts

### Draft save

The request should carry:

- form identity;
- expected form revision;
- complete or partial criterion update values, if the API contract chooses partial updates;
- request/correlation ID.

The service should reject stale revisions or invalid criterion values. It should validate criterion membership and completeness only against the configuration version pinned to the relevant form. It should return the acknowledged state only after transaction commit.

### Final submission

The request should carry:

- form identity;
- idempotency key;
- optional submission revision/context;
- request/correlation ID.

The response resolves to:

- newly accepted submission;
- existing identical submission;
- conflicting/stale rejection.

The business state must not become Processing or Rejected in persisted Prisma lifecycle state.

### Correction

The request should carry:

- final-submission and criterion identity;
- new value;
- mandatory reason;
- expected effective-result version or sequence policy.

The response includes the server correction sequence and current effective value. Conflicting or stale correction sequences must be serialized or rejected.

## 6. Transaction Boundaries

### Draft save transaction

Lock or update the form row in a transaction:

1. verify form state and ownership;
2. compare revision;
3. load the configuration version pinned to the form;
4. validate scale and criterion membership using that pinned version;
5. persist/upsert current draft values;
6. increment revision;
7. update acknowledgement metadata;
8. append correlated draft audit event if policy requires.

`DraftCriterionValue` is current acknowledged draft state. The current draft revision must not be interpreted as a completed result.

### Final submission transaction

1. lock form/submission state;
2. verify ownership, state, and completeness;
3. load the configuration version pinned to the form;
4. resolve idempotency key;
5. create or confirm final submission;
6. create immutable criterion snapshots against the pinned configuration;
7. set form Completed;
8. seed/derive effective values;
9. append final-submission audit event;
10. commit atomically.

No partial snapshot or form completion may survive without the transaction.

### Correction transaction

1. lock final submission/current effective sequence;
2. validate Administrator role and reason;
3. verify criterion/scope;
4. read latest effective value;
5. allocate next server sequence;
6. append correction;
7. append/update effective projection;
8. append audit event;
9. commit atomically.

No correction transaction may update `FinalSubmission`, `CriterionSnapshot`, or any original submitted value.

### Export transaction/read

Use one consistent server read snapshot or transaction at the export boundary. It must not combine:

- one correction version for one team;
- another correction version for another team;
- inconsistent scoring configuration references.

The export audit event should record actor, competition/team scope, export outcome, and correlation ID. Historical export artifacts are not proposed until policy approval.

## 7. Persistence Design

### Existing implemented entities

The existing Prisma entities remain the persistence baseline:

- `User`;
- `Competition`;
- `Team`;
- `JudgeAssignment`;
- `Session`;
- `ScoringConfiguration`;
- `ScoringSection`;
- `ScoringCriterion`;
- `ScoringForm`;
- `DraftCriterionValue`;
- `FinalSubmission`;
- `CriterionSnapshot`;
- `ScoreCorrection`;
- `EffectiveCriterionValue`;
- `AuditEvent`.

No Prisma schema or migration change is made by this phase.

### Scoring configuration version pinning

Future implementation must give `ScoringForm` a direct reference to the `ScoringConfiguration` version used when the form is created. The existing schema currently does not provide this direct reference, so adding it is a future implementation/schema prerequisite.

The versioning behavior is:

- new forms use the configuration version active at form creation;
- existing drafts remain pinned to their original version;
- activating version 2 does not alter existing drafts pinned to version 1;
- draft and final validation load the form-pinned version;
- final submission records the exact pinned version and snapshots criterion context;
- no existing-form reassignment or migration policy is implied.

This is the preferred architectural direction because it avoids silent remapping or validation changes for in-progress judging.

### Correction sequence and audit correlation

Per-final-submission sequencing is recommended because the existing `ScoreCorrection` model is already scoped by `finalSubmissionId` and has a unique `[finalSubmissionId, sequence]` constraint. This provides:

- submission-scoped uniqueness;
- submission-row locking for deterministic concurrent correction;
- deterministic effective-result replay;
- direct audit/correlation context.

Per-form sequencing has the same result under the current one-submission-per-form model, but would be a less direct fit and require the form/correction relationship to carry the scope. Neither scope is a stakeholder decision until the data model changes; per-submission is the documented technical recommendation.

An accepted correction is an immutable append-only record. It is not a lifecycle state. Invalid requests are command outcomes. Effective values are derived projections.

### Audit versus draft state

`AuditEvent` is append-only and separate from `DraftCriterionValue`, `ScoringForm.revision`, and optional draft revision history:

- current draft values and revision belong to the current acknowledged draft state;
- optional historical draft audit records must not be inferred from the absence of revision-history entities;
- existing requirements identify draft creation/update audit as required "where required" for operational traceability;
- final submission, rejected completed-form mutation, correction, team-order change, sensitive session/account events, and exports require explicit audit evidence under the approved baseline;
- routine draft values are not automatically a completed result or immutable score history.

D-09 retention values and any audit artifact-retention policy remain unresolved and are not invented here.

### Existing PostgreSQL protections

Preserve:

- runtime/migration role separation;
- runtime denial of protected update/delete/TRUNCATE operations;
- migration-only schema administration;
- partial unique active-session index;
- form, submission, snapshot, correction, and effective-value uniqueness;
- approved score-scale checks;
- append-only corrections/audit;
- foreign-key and restrict semantics.

The implementation must continue to use the runtime role and not weaken migrations or grants.

### Unique identity and scope

Internal UUIDs remain authoritative.

Display-number uniqueness remains unresolved:

- team number scope;
- Judge number scope;
- export name/number collision handling.

No global display-number uniqueness assumption should be implemented before stakeholder approval.

### Existing integrity gaps to address in implementation

These are risks to implement as controls, not findings that this architecture resolves by code:

- route audit must remain deny-by-default;
- every service mutation must recheck resource scope and state;
- correction sequence scope must be explicitly selected and applied consistently;
- export consistency must use one effective/configuration state;
- D-01/D-02 fields must remain absent or unresolved until approved.

## 8. Authorization Matrix

| Capability | Judge | Secretary | Administrator |
|---|---:|---:|---:|
| competition/team read | authorized scope | authorized baseline | yes |
| team/order administration | no | no | yes |
| Judge assignment/account administration | no | no | yes |
| own form/draft read/write | yes, owner | no | no |
| own final submit | yes, owner | no | no |
| submitted/effective read | no baseline own totals/scores | yes | yes |
| other Judge submitted read | no | yes as authorized read | yes |
| aggregate totals while judging | no | yes for submitted/effective baseline | yes |
| correction | no | no | yes |
| correction history | no | no baseline | yes |
| audit review | no | no baseline | yes |
| XLSX export | no | yes | yes |

The baseline Secretary-specific competition assignment is absent. This must not be invented as a new restriction.

## 9. Audit Persistence Boundary

Sensitive operations must use a trusted application audit service. The audit service must:

- use server-derived actor identity;
- include correlation ID;
- include target and outcome;
- avoid credentials and secrets;
- preserve previous/new values only where permitted;
- append a database-level protected record;
- deny normal update/delete.

Audit review itself is controlled and, where practical, audited.

## 10. Race Conditions and Risks

| Race/risk | Control |
|---|---|
| simultaneous draft saves | form revision + atomic transaction |
| simultaneous final submissions | form/submission uniqueness + idempotency |
| stale submit after completed | state check and Completed lock |
| response loss | reconciliation + same-key retry |
| simultaneous corrections | submission/effective sequence serialization |
| correction plus effective read | transaction/read at one version |
| cross-competition form access | form, assignment, team, competition relationship check |
| Judge-to-Judge access | principal-derived ownership and private resource projection |
| correction history leakage | role capability and Administrator-only route |
| direct protected-table mutation | runtime role and trigger/grant protections |
| export inconsistency | one read/export transaction and version context |

## 11. Technical Assumptions Requiring Validation

- PostgreSQL is the authoritative consistency boundary.
- form revision is incremented only on server-acknowledged draft updates.
- correction sequence scope may be per final submission or per form, but one explicit scope must be selected before implementation.
- idempotency-key contract may use a client-generated key stored with the final submission.
- real-time status transport is optional and must not replace server reads.
- export consistency can use a transaction or read model; historical export snapshots remain unapproved.
- D-11 local storage is not part of server persistence and is only a client synchronization concern.
- D-07/D-08 configuration values require operational security approval.

## 12. Implementation Readiness

**Ready for architecture planning:**

- authentication/session integration;
- role and resource authorization;
- form identity and revision;
- immutable final submission and snapshots;
- append-only correction/effective/audit records;
- PostgreSQL integrity protections;
- consistent export read design.

**Blocked by open decisions:**

- exact criterion and formula implementation;
- strict/free team workflow;
- final Secretary correction-history exposure;
- competition lifecycle/retention;
- audit retention;
- backup/recovery;
- offline draft behavior;
- timeout/lockout production values.
