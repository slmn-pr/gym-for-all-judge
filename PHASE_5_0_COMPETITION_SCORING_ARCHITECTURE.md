# Phase 5.0 - Competition and Scoring Workflow Architecture

**Document status:** Architecture specification  
**Implementation status:** No source code, API, Prisma schema, migration, or UI implementation is part of this phase  

## 1. Purpose

This document specifies the architecture for competition management and judge scoring workflows. It is based on the approved PRD, security requirements, RTM, domain documents, PostgreSQL implementation, and Phase 4 security reports.

This specification does not:

- approve or invent criterion names or section distribution;
- approve a scoring formula or rounding policy;
- decide whether judging must follow draw order;
- add competition lifecycle states;
- introduce a new persistence abstraction when an existing aggregate or read model is sufficient;
- claim implementation or test completion.

## 2. Source Baseline

The following documents are authoritative for this design:

- `docs/PRD_EN.md`
- `docs/Requirements_Traceability_Matrix_EN.md`
- `docs/Security_and_Anti-Collusion_Requirements_EN.md`
- `docs/architecture/DOMAIN_MODEL.md`
- `docs/architecture/DOMAIN_LIFECYCLES.md`
- `docs/architecture/DOMAIN_DECISION_MAPPING.md`
- `docs/architecture/DOMAIN_BOUNDARIES.md`
- `docs/architecture/FINAL_ARCHITECTURE_REVIEW.md`
- `docs/architecture/PHASE_3_IMPLEMENTATION_REPORT.md`
- `docs/architecture/PHASE_3_1_PERSISTENCE_REVIEW.md`
- `docs/architecture/PHASE_3_2_PERSISTENCE_REMEDIATION_REPORT.md`
- `docs/architecture/PHASE_3_3_DATABASE_OPERATIONAL_HARDENING_REPORT.md`
- `docs/architecture/PHASE_4_1_AUTHENTICATION_IMPLEMENTATION_REPORT.md`
- `docs/architecture/PHASE_4_2_AUTHORIZATION_IMPLEMENTATION_REPORT.md`
- `docs/architecture/PHASE_4_2_1_POSTGRESQL_AUTHORIZATION_VERIFICATION_REPORT.md`
- `docs/architecture/PHASE_4_DECISION_MAPPING.md`
- `PHASE_4_3_SECURITY_INTEGRATION_REVIEW_REPORT.md`
- `PHASE_4_3_1_SECURITY_HARDENING_REPORT.md`

## 3. Existing Implementation Versus Proposed Architecture

### 3.1 Existing implemented capabilities

The architecture baseline already contains:

- dedicated `User` accounts with Judge, Competition Secretary, and Administrator roles;
- server-derived session identity and server-side active-session validation;
- atomic replacement of a Judge's active session;
- logout and revocation/inactivation handling;
- deny-by-default route role authorization with an explicit public-route mechanism;
- Judge form ownership and cross-competition/resource authorization boundaries;
- Secretary denial for correction and correction-history operations;
- Administrator-only correction capability and mandatory correction-reason guard;
- PostgreSQL-enforced runtime/migration privilege separation;
- PostgreSQL protection against direct update/delete/TRUNCATE of protected submissions, snapshots, corrections, and audit events;
- persistence models for competition, teams, judge assignments, scoring configuration, forms, drafts, submissions, corrections, effective values, sessions, and audit events;
- form-level `revision`;
- stable form uniqueness;
- one final submission per form;
- idempotency key storage;
- approved 0/0.2/0.4/0.6/0.8/1 score checks;
- append-only correction and audit persistence protections.

These statements describe the existing implementation reports and are not Phase 5 test claims.

### 3.2 Proposed next architecture

Phase 5 proposes application workflow boundaries for:

- competition and team administration;
- JudgeAssignment lifecycle and competition-specific Judge ownership;
- versioned scoring-configuration activation;
- draft creation and acknowledged revisions;
- final-submission transaction and reconciliation;
- immutable snapshot and effective-value projections;
- Administrator correction transaction and correction sequencing;
- Secretary status and effective-result read models;
- export consistency;
- audit correlation across every sensitive workflow.

The proposal uses existing domain aggregates and persistence entities. It does not require a new orchestration framework or workflow engine.

### 3.3 Unresolved decisions

The following decisions remain outside this architecture:

| ID | Decision | Dependency |
|---|---|---|
| D-01 | exact 24-criterion distribution across four sections | final scoring configuration, form UI, criterion snapshots, export fields |
| D-02 | total formula, precision, and rounding | judge totals, effective totals, Secretary views, exports |
| D-03 | strict draw-order judging or free selection from the ordered list | team availability, next-team navigation, form-opening rules |
| D-07 | session idle and absolute lifetime | session policy and replacement/expiration behavior |
| D-08 | failed-login threshold and lockout duration | distributed sign-in protection and account recovery |
| D-06 | competition retention and archival | competition lifecycle and deletion/archival operations |
| D-09 | audit retention | retention/archival operations |
| D-10 | backup, RTO/RPO, and pending-submission recovery | operational recovery procedure |
| D-11 | offline draft persistence and account switching | client synchronization and local storage policy |

Display-number uniqueness and export reproducibility remain separate unresolved technical-policy questions identified in the final architecture review.

### 3.4 Approved baseline constraints

D-04 and D-05 are established baseline requirements, not open decisions:

- D-04: only the Administrator may correct a submitted score. Judges and Competition Secretaries are denied correction authority. Any exception requires a formal PRD and Security Requirements change.
- D-05: Competition Secretaries cannot access correction history. Secretaries may receive current effective results, but correction-history APIs and audit endpoints remain Administrator-only unless both requirements are formally changed.

These restrictions are not alternatives for implementation planning and must not be weakened.

## 4. Domain and Aggregate Responsibilities

```mermaid
flowchart LR
  C[Competition Aggregate] --> T[Team Aggregate]
  C --> JA[JudgeAssignment]
  C --> SC[ScoringConfiguration]
  JA --> SF[ScoringForm Aggregate]
  T --> SF
  SF --> FS[FinalSubmission]
  FS --> SNAP[Criterion Snapshots]
  FS --> CORR[Score Correction Aggregate]
  FS --> EV[Effective Result Read Model]
  AUTH[Authentication and Authorization] --> C
  AUTH --> SF
  AUTH --> CORR
  A[Audit Append-Only Store] --> C
  A --> SF
  A --> CORR
```

### Competition Aggregate

Owns competition identity and administrator-managed metadata. It may reference teams, JudgeAssignments, and scoring configurations. It must not own judge draft state or calculate scores.

### Team Aggregate

Owns team fields and the stored official performance order. No competition lifecycle or score mutation is owned here.

Team-order changes are Administrator operations and must preserve audit traceability. D-03 does not change the stored order; it only determines whether the Judge workflow constrains form selection.

### JudgeAssignment

Owns the relationship between an account and a competition. Assignment status must be active for Judge scoring operations.

### ScoringConfiguration

Owns the versioned set of sections and criteria, display order, required flags, permitted scale reference, and calculation-policy reference.

A later edit must create a new version. D-01 and D-02 remain unresolved. A final submission references the exact approved configuration version and copies the relevant configuration context into immutable snapshots.

#### Configuration pinning

A ScoringForm must hold a direct immutable foreign-key reference to the exact ScoringConfiguration version assigned when the form is created. This makes existing drafts, submissions, and exports independent of later Administrator activations.

- A new form is pinned to the configuration version active when the form is created.
- Existing Not Started or In Progress forms remain pinned to their existing configuration version.
- Activating version 2 does not change drafts, required criteria, or permitted configuration data for forms pinned to version 1.
- Draft validation loads the configuration through the form's pinned reference, never through "latest active" alone.
- Final submission validates required criteria and snapshots the exact configuration version pinned to the form.
- New forms use the newly active version.
- Configuration activation does not silently migrate or reassign existing forms. Any reassignment policy would require a separate approved requirement.

Historical submissions and corrections remain interpretable against the configuration version pinned to their form. Activating a new version never silently substitutes or overwrites that reference.
The existing Prisma schema is not modified by this documentation phase.

### ScoringForm

Owns:

- stable Judge/team/competition identity;
- server lifecycle status;
- form-level optimistic revision;
- acknowledged draft values;
- final-submission reference.

This is the key concurrency and lock boundary.

### FinalSubmission

Owns the accepted immutable result, configuration version, idempotency reference, submission timestamp, and immutable criterion snapshots.

No ordinary operation may update or delete a final submission or snapshot.

The future persistence model must retain the `(formId, idempotencyKey)` scope, request fingerprint, association to the accepted FinalSubmission, and unique constraint for the selected scope. It must be possible to distinguish exact retries from conflicting key reuse or a different key.

### ScoreCorrection

Owns append-only correction records. A correction references the immutable submission and criterion and contains previous/new/effective-before/effective-after values, reason, actor, timestamp, and server sequence.

### Effective Result Read Model

Composes immutable submissions and correction history. It has no authority to alter the original submission. Its current criterion and, after D-02 approval, total values are used by Secretary and export reads.

### Audit Append-Only Store

Records sensitive actors, actions, targets, outcomes, request/correlation IDs, relevant old/new values, and reasons. Audit access is Administrator-only in the baseline; access itself should be audited where practical.

A legitimate replay with the same form, key, and fingerprint returns the existing accepted result and is not audited as a rejected mutation.

Changed-payload key reuse, use of a different key after accepted submission, or another prohibited mutation against a Completed form is a conflicting attempt and must generate a durable rejected-attempt AuditEvent. The audit must be committed in a separate durable audit transaction or equivalent outbox operation, independently of the rollback of the rejected business transaction. An AuditEvent written only inside a transaction that later rolls back is not considered durable evidence.

The baseline audit policy is:

| Operation | Audit policy |
|---|---|
| Draft creation | Required |
| Routine acknowledged draft value updates | Policy-dependent |
| Final submission | Required |
| Rejected mutation attempt against a Completed form | Required |
| Score correction | Required |
| Team-order changes | Required |
| ScoringConfiguration activation | Required |
| Sensitive account/session operations | Required |
| Export operations | Required |
| Audit-log review/access | Required |

AuditEvent is an immutable evidence record, not the source of truth for current draft values. Current draft values and revision state remain in ScoringForm and DraftCriterionValue persistence. Optional draft revision/history retention is separate. Routine draft updates do not imply indefinite immutable score-history retention. D-09 audit retention remains unresolved.

## 5. Architecture Workflow

### 5.1 Competition and team management

An Administrator creates or edits competition metadata and teams. Team activation/deactivation uses the existing active/inactive status. The approved baseline contains no competition planning/active/closed/archived lifecycle and therefore no such transitions should be introduced.

Before judging:

1. create or maintain competition;
2. maintain team identity and official performance order;
3. maintain active/inactive JudgeAssignments;
4. activate an approved scoring configuration;
5. create or reconcile stable forms for authorized Judge/team combinations.

Business rules for competition deletion/archival remain blocked by D-06.

### 5.2 Judge team selection

The Judge can view teams in stored official order.

- D-03 unresolved: architecture must not declare a strict or free-selection rule.
- An implementation may prepare both team-list presentation and server eligibility as policy inputs, but cannot enforce a stakeholder policy until D-03 is approved.
- A team availability rule must operate independently for each Judge; completion by one Judge must not block another Judge.

### 5.3 Draft lifecycle

```mermaid
stateDiagram-v2
  [*] --> NotStarted
  NotStarted --> InProgress: server accepts opening draft
  InProgress --> InProgress: server acknowledges value and revision
  InProgress --> Completed: server accepts final submission
  Completed --> [*]
```

Draft operations:

1. derive identity from the server session and active JudgeAssignment;
2. verify form ownership and competition/team scope;
3. verify form state permits saving;
4. validate criterion membership and configuration version;
5. validate the score against the approved scale;
6. compare the expected revision;
7. atomically persist current acknowledged values and increment revision;
8. return the acknowledged revision and server-confirmed draft state;
9. emit a correlated audit event when required by policy.

Unsynchronized local selections are presentation/client state only. They are never server confirmation.
Draft validation must use the configuration version pinned to the ScoringForm, never the latest active version as a substitute.

The lifecycle categories are:

- **Server-authoritative business lifecycle:** `NotStarted`, `InProgress`, `Completed`;
- **Client synchronization state:** `PendingSync`, used only locally and not persisted as form state;
- **Technical request outcomes:** `SubmissionProcessing` and `SubmissionFailed`, used only to present request and reconciliation status.

No client state or technical request outcome may cause the server to mark a form `Completed`.

### 5.4 Final submission

The server, not the UI submit click, establishes `Completed`.

In one database transaction:

1. authenticate the request;
2. authorize the Judge and verify form ownership and active assignment;
3. acquire the form-level lock or equivalent serialization mechanism;
4. reconcile any existing accepted submission and idempotency record scoped by `(formId, idempotencyKey)`;
5. if the key and deterministic request fingerprint both match, return the existing accepted result;
6. if the key is reused with a different fingerprint, return Conflict;
7. if an accepted submission exists under a different key, return Conflict;
8. only with no accepted submission, validate the form state, expected revision, pinned configuration, completeness, criterion mapping, and permitted score values;
9. persist the final submission, immutable criterion snapshots, idempotency record, fingerprint, submission association, and Completed state transition atomically.

Idempotency reconciliation occurs before a retry can be rejected merely because the form state is already Completed. Authorization and ownership checks still apply to every retry. The lock and one-submission-per-form/unique-idempotency constraints prevent a second accepted result under concurrent requests or a different key.

The request fingerprint deterministically represents semantically relevant request content, including submitted revision and scoring payload. It distinguishes an exact retry from key reuse with changed content; this design does not prescribe a hashing algorithm.

No judge total is exposed or calculated until D-02 is approved. The existing form state and snapshot structures may complete without that formula.

### 5.5 Final-submission reconciliation

API processing and failed responses are technical outcomes only. They must not become persistent business states.

After a response loss or network retry:

- the client uses the server reconciliation endpoint or form state read;
- the server authenticates and authorizes the retry, then reconciles it under the form lock;
- identical idempotency requests resolve to the existing accepted submission;
- a different key or conflicting accepted submission is rejected as a conflict, not duplicated;
- the client may display Completed only after a server response or reconciled server state.

### 5.6 Corrections

```mermaid
sequenceDiagram
  participant A as Administrator
  participant API as API/Application Service
  participant DB as PostgreSQL
  participant SEC as Secretary
  A->>API: correction request + criterion + new value + reason
  API->>API: role, reason, resource, state validation
  API->>DB: transaction
  DB->>DB: lock submission/effective state
  DB->>DB: append ScoreCorrection
  DB->>DB: update/append effective projection
  DB->>DB: append audit event
  API-->>A: acknowledged effective result
  SEC->>API: effective result/status read
```

Correction invariants:

- Administrator role only;
- mandatory nonblank reason;
- valid approved value;
- correction references a finalized submission;
- original snapshot remains unchanged;
- server sequence is deterministic and serialized;
- effective-before/effective-after values are preserved;
- transaction rollback removes partial correction/effective/audit changes;
- Secretary reads only current effective values in the baseline;
- Secretary correction-history read remains denied by the approved D-05 baseline.

D-04 is already the approved Administrator-only baseline. It must not be broadened.

Correction command outcomes, immutable correction records, and effective-result projections are distinct:

- invalid or unauthorized correction requests are rejected as command outcomes;
- accepted corrections create append-only immutable `ScoreCorrection` records;
- each FinalSubmission has its own correction sequence; the first accepted correction is sequence `1` and later accepted corrections increment within that submission;
- sequence assignment is serialized under the submission/effective-state lock to prevent duplicate sequences;
- the original FinalSubmission and CriterionSnapshots remain immutable;
- `EffectiveResult` is a derived projection of the original snapshot and accepted corrections.

### 5.7 Effective results

For each submitted criterion:

1. start from `CriterionSnapshot.submittedValue`;
2. replay corrections in server sequence or read the current effective projection;
3. expose the latest effective value to Secretary and Administrator result reads;
4. use the same effective values for exports.

Judge and aggregate reads must use separate projections that never disclose another Judge or totals.

No approved formula should be embedded before D-02.

### 5.8 Export

Secretary and Administrator export operations use one consistent database snapshot for a single export operation. The snapshot must include the relevant competition, teams, forms, submissions, corrections, effective results, and form configuration references.

At minimum:

- entire competition;
- specific team;
- by Judge;
- resolve each form using its own pinned ScoringConfiguration version;
- use the current effective result for each applicable FinalSubmission;
- preserve the relationship between each result and the configuration version used by its form;
- never replace a pinned configuration with the currently active configuration;
- not assume that all forms in a competition use the same configuration version;
- sort teams by official performance order;
- include only the current user's authorized projection;
- create a correlation-traceable export audit event.

Database snapshot consistency is required within one export operation. Historical export artifact reproducibility and long-term retention are separate unresolved policy/design concerns; this architecture does not invent artifact retention or replay.

## 6. Security Integration

### 6.1 Mandatory checks

Every competition, team, form, submission, correction, status, audit, and export operation must apply:

1. server-derived session identity;
2. active session and active account validation;
3. deny-by-default role authorization;
4. resource/competition scope validation;
5. active JudgeAssignment validation for Judge operations;
6. lifecycle and optimistic concurrency validation;
7. server-side result projection.

Judge identity and role must never be accepted from request body/query fields.

### 6.2 Judge isolation

Judge reads are limited to:

- their own forms;
- their active assignments;
- teams in authorized competition scope;
- own save/status and submission state;
- no own total while judging;
- no another-Judge score/status, aggregate/final result, or confidential account data.

The baseline does not expose own submitted criterion scores unless a future product decision changes the baseline.

### 6.3 Secretary isolation

Secretary reads may include submitted/effective information and judging status. Secretary mutation, correction, account, assignment, session, and correction-history operations are denied in the baseline.

### 6.4 Administrator boundaries

Administrator read scope includes operations and audit records permitted by the role. Administrator writes require normal authorization and server validation. Corrections are never silent overwrites.

## 7. Data Integrity and Transaction Requirements

The implementation must preserve:

- stable UUID internal identifiers;
- form uniqueness by competition/team/assignment;
- one final submission per form;
- idempotent submission identity;
- form revision optimistic concurrency;
- approved score-scale database checks;
- snapshot immutability;
- append-only correction and audit protections;
- runtime database role restrictions;
- migration-only schema administration;
- referential integrity and restrict behavior for historical records.

Draft current-value storage may be upserted within the form transaction; it must not be represented as a submission.

Corrective writes must serialize on the final submission or effective-state sequence. A transaction must re-read the latest effective value, apply the next server sequence, and reject stale sequence assumptions.

## 8. Risks and Contradictions

### Resolved in the existing architecture

- immutable submissions and snapshots;
- correction sequencing concept;
- database uniqueness for form/submission/session;
- optimistic draft revisions;
- consistent effective-export direction;
- fail-open role metadata vulnerability is hardened in Phase 4.3.1.

### Open risks

1. D-01/D-02 prevent final scoring configuration and totals.
2. D-03 can materially change the approved team-selection workflow.
3. A correction race can produce an incorrect effective value if sequence and current effective state are not locked together.
4. Final-submission response loss can leave the client uncertain without reconciliation and idempotency.
5. D-11 is unresolved and must not accidentally treat browser-storage draft values as confirmed server data.
6. D-07 and D-08 are unresolved; session timeout and distributed failed-login protection must not be invented.
7. Judge/team display-number uniqueness and export scope remain unresolved.
8. Secretary-specific competition assignment is not modeled in the baseline. The approved Secretary can use authorized competition read APIs; a future restriction would be a formal requirement change.
9. Live HTTP end-to-end and deployed-production verification remain outside the reviewed reports.
10. Historical export, audit retention, and backup/recovery are policy-dependent and must not be inferred.

## 9. Implementation Recommendation

### Approved for architecture

- current aggregate and package boundaries;
- server-authoritative authentication and authorization;
- Judge ownership and active-assignment checks;
- draft/form revision concurrency;
- final-submission idempotency and immutable snapshots;
- Administrator-only append-only correction;
- effective-result read model;
- append-only audit integration;
- existing PostgreSQL integrity protections.

### Approved with conditions
- Capability-specific bounded planning may proceed independently where no unresolved decision affects that capability:
  - Competition CRUD, Team CRUD, official team-order storage, Judge assignment, and basic management infrastructure do not depend on D-01, D-02, or D-03.
  - Generic versioned ScoringConfiguration infrastructure may proceed without hardcoding D-01 criterion distribution or D-02 formulas.
- D-03 blocks only the final strict-sequential versus free-selection team policy.
- D-01 blocks exact criterion-distribution and completeness rules, not generic configuration versioning.
- D-02 blocks final formulas, totals, precision, and rounding, not generic score data structures.
- D-06, D-07, D-08, D-09, D-10, and D-11 remain unresolved where they affect the relevant capability.
- D-04 and D-05 remain fixed approved baseline constraints.

### Rejected

- exact D-01 criteria or distribution assumptions;
- D-02 formula, precision, or rounding assumptions;
- D-03 strict/free-selection assumptions;
- invented competition lifecycle states;
- Judge or Secretary correction authority;
- Judge visibility of totals or other Judge submissions;
- local draft state as server-confirmed completion;
- silent correction overwrite;
- ordinary database/API mutation of immutable submissions or audit records.

**Final recommendation:** Architecture documentation is approved. Competition, team, team-order, Judge-assignment, and generic configuration-versioning infrastructure may be bounded for implementation planning without resolving D-01/D-02/D-03. Final scoring formulas, exact criterion completeness, and team-selection enforcement remain blocked by their respective decisions. Actual implementation authorization is separate and is not granted by this documentation pass.
