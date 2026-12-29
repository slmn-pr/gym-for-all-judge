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
This is the approved D-05 baseline. Secretary access to submitted and current effective results is permitted, but historical correction records and correction-history APIs remain unavailable to Secretaries. Access to a current EffectiveResult must not be interpreted as access to its correction history. A future change requires an explicit formal policy decision.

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
- idempotency key scoped to `(formId, idempotencyKey)`;
- submitted revision;
- scoring payload;
- request/correlation ID.

The response resolves to:

- newly accepted submission;
- existing identical submission;
- conflicting/stale rejection.

The business state must not become Processing or Rejected in persisted Prisma lifecycle state.

The server must process a final submission in this order:

1. authenticate the request;
2. authorize the Judge and verify form ownership and active assignment;
3. acquire the form-level lock or equivalent serialization mechanism;
4. reconcile the existing accepted submission and idempotency record scoped by `(formId, idempotencyKey)`;
5. return the previously accepted result for a matching request fingerprint;
6. return Conflict for key reuse with a different fingerprint;
7. if an accepted submission exists under a different key, return Conflict;
8. only if no accepted submission exists, validate form state, expected revision, pinned scoring configuration, completeness, criterion mapping, and approved score values;
9. atomically persist the accepted final submission, immutable snapshots, idempotency record, and Completed transition.

This reconciliation must occur before Completed-state rejection. Retries remain authorization- and ownership-checked, and concurrent/different-key requests cannot create a second accepted submission.

The request fingerprint is a deterministic representation of semantically relevant request content, including the submitted revision and scoring payload. It is used to distinguish an exact retry from reuse of a key with changed content. This architecture does not prescribe a hashing algorithm.

| Situation | Expected result |
|---|---|
| Same form + same key + same fingerprint | Return the previously accepted submission result |
| Same form + same key + different fingerprint | Conflict |
| Accepted submission + different key | Conflict |
| No accepted submission + valid new request | Validate and process the submission |
| Retry after response loss, with matching request identity | Return the previously accepted result |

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

1. authenticate and authorize the principal;
2. verify Judge role, active assignment, and form ownership;
3. lock the form/submission state;
4. reconcile the existing accepted submission and idempotency record by `(formId, idempotencyKey)`;
5. return the existing identical result or conflict before any Completed-state rejection;
6. compare the deterministic request fingerprint derived from submitted revision and scoring payload;
7. when no accepted submission exists, load and validate the form-pinned configuration, state, expected revision, completeness, criterion mapping, and approved values;
8. create the immutable final submission and criterion snapshots;
9. persist the idempotency key, fingerprint, and accepted-submission association;
10. set form Completed;
11. seed/derive effective values;
12. append the required final-submission audit event;
13. commit atomically.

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

Use one consistent database snapshot or transaction for the relevant competition, forms, submissions, corrections, effective results, and configuration references. Resolve each form through its own direct pinned ScoringConfiguration reference.

The export must:

- use the current effective result for each applicable FinalSubmission;
- preserve the relationship between each effective result and the form-pinned configuration version;
- never substitute the currently active configuration for a form's pinned version;
- not assume all forms in a competition have the same configuration version;
- not combine different effective-result or configuration states within the same export operation.

Database snapshot consistency is the required export-transaction property. Historical export artifact reproducibility and long-term retention remain unresolved and are not invented. The required export audit event records actor, scope, outcome, and correlation ID.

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

### Final-submission idempotency persistence

The future persistence model must retain enough information to enforce:

- idempotency key uniqueness within `(formId, idempotencyKey)`;
- the deterministic request fingerprint;
- association with the accepted FinalSubmission;
- the accepted/finalized submission result.

The persistence model must preserve the form-level lock or equivalent serialization and the one-accepted-submission constraint. No actual Prisma schema or migration change is made by this document.

### Correction sequence and audit correlation

Correction sequence numbers are scoped per FinalSubmission:

- each FinalSubmission has an independent sequence;
- the first accepted correction has sequence `1`;
- subsequent accepted corrections increment that submission's sequence;
- a submission/effective-state lock and `[finalSubmissionId, sequence]` uniqueness serialize concurrent correction requests;
- sequence assignment is deterministic within the submission;
- records remain append-only;
- the original submission and snapshots remain immutable;
- EffectiveResult is the derived/current projection, not replacement correction history.

An accepted correction is an immutable append-only record. It is not a lifecycle state. Invalid requests are command outcomes. Effective values are derived projections.

### Audit versus draft state

`AuditEvent` is append-only and separate from `DraftCriterionValue`, `ScoringForm.revision`, and optional draft revision history:

- current draft values and revision belong to the current acknowledged draft state;
- optional historical draft audit records must not be inferred from the absence of revision-history entities;
- draft creation is required auditing;
- routine acknowledged draft value updates are policy-dependent;
- final submission, rejected Completed-form mutation, correction, team-order change, ScoringConfiguration activation, sensitive account/session operations, export, and audit review are required auditing;
- routine draft values are not automatically immutable score history or completed-result evidence.

Legitimate idempotent replay is not a rejected mutation: with the same form, key, and fingerprint, the service returns the existing accepted result and must not create a rejected-attempt audit event.

A conflicting mutation attempt must generate an auditable security/business event. This includes reuse of the same key with a different fingerprint, use of a different key after acceptance, or another prohibited mutation against a Completed form.

The audit event for a rejected attempt must survive rollback of the rejected business operation. The safe boundary is a separate durable audit transaction or equivalent outbox transaction committed independently from the rejected business transaction: it does not belong inside a transaction that will be rolled back. The independently committed audit record must preserve append-only AuditEvent protections and must not be interpreted as D-09 retention policy.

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
- correction sequence scope is per FinalSubmission and must be serialized and unique within that submission;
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
| correction history | no | no - approved D-05 denial | yes |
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
| stale submit after completed | reconcile accepted submission/key under form lock before Completed-state rejection; conflict or existing-result outcome |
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
- the idempotency-key contract may use a client-generated key stored with the final submission;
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
The following basic capabilities may be planned independently: Competition CRUD, Team CRUD, official team-order storage, Judge assignment, and generic versioned ScoringConfiguration infrastructure. D-01 blocks exact criterion distribution/completeness only. D-02 blocks formula/total/precision/rounding implementation only. D-03 blocks final team-selection enforcement only.

**Blocked by open decisions:**

- exact criterion and formula implementation;
- strict/free team workflow;
- competition lifecycle/retention;
- audit retention;
- backup/recovery;
- offline draft behavior;
- timeout/lockout production values.
