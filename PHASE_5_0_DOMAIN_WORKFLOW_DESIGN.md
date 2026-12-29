# Phase 5.0 - Domain Workflow Design

**Document status:** Domain specification  
**Scope:** competition, team, assignment, scoring, correction, effective-result, and audit workflows  

## 1. Domain Principles

- server state is authoritative;
- Judge operations are owner-scoped;
- final submissions are immutable;
- corrections append history and derive effective values;
- audit events are append-only evidence;
- no open stakeholder decision is encoded as a business rule;
- no new aggregate or workflow engine is introduced unless its necessity is explicit.

## 2. Aggregate Design

| Aggregate/read model | Responsibility | Existing persistence |
|---|---|---|
| Competition | administrator-managed competition identity and metadata | `Competition` |
| Team | team fields and official performance order | `Team` |
| JudgeAssignment | Judge/account relationship to competition | `JudgeAssignment` |
| ScoringConfiguration | versioned sections, criteria, and policy references | `ScoringConfiguration`, `ScoringSection`, `ScoringCriterion` |
| ScoringForm | draft revision, lifecycle, ownership, final reference | `ScoringForm`, `DraftCriterionValue` |
| FinalSubmission | immutable accepted result and snapshots | `FinalSubmission`, `CriterionSnapshot` |
| ScoreCorrection | append-only correction history | `ScoreCorrection` |
| EffectiveResult | current effective criterion values and later approved totals | `EffectiveCriterionValue` |
| Session | revocable server authentication state | `Session` |
| AuditEvent | append-only security and business evidence | `AuditEvent` |

## 3. Stable Workflow States

The state model is separated into three categories:

1. **Server-authoritative business lifecycle:** `NotStarted`, `InProgress`, `Completed`.
2. **Client-side synchronization state:** `PendingSync`, used only in the Judge client to distinguish unsynchronized local values from acknowledged server draft state.
3. **Technical request outcomes:** `SubmissionProcessing` and `SubmissionFailed`, used only for UI/request handling and reconciliation.

Client synchronization and technical request outcomes are never persisted as ScoringForm lifecycle states.

### Competition

The approved baseline does not define an operational competition state. This design uses only Administrator create/edit and team/assignment management operations. D-06 controls retention and archival; no lifecycle enum is proposed.

### Team

```mermaid
stateDiagram-v2
  [*] --> Inactive
  Inactive --> Active
  Active --> Inactive
```

Team deletion/destruction and reactivation restrictions require further approval.

### JudgeAssignment

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Inactive
  Inactive --> Active
```

An inactive assignment rejects Judge form operations. Assignment deactivation must be server-authoritative and audited.

### ScoringForm

```mermaid
stateDiagram-v2
  [*] --> NotStarted
  NotStarted --> InProgress: acknowledged draft/open
  InProgress --> InProgress: acknowledged revision
  InProgress --> Completed: accepted final submission
  Completed --> [*]
```

No `InProgress -> NotStarted` rollback transition is approved.

| State | Meaning | Judge mutation | Secretary display |
|---|---|---|---|
| Not Started | no server-acknowledged draft | may open/save subject to policy | not completed |
| In Progress | at least one acknowledged draft state exists | may update own draft | not completed |
| Completed | server accepted final submission | denied | submitted/completed |

Processing and Rejected are technical/API outcomes, not persistent business lifecycle states. Draft acknowledgement, final acceptance, and form lifecycle remain server-authoritative.

## 4. Competition and Team Workflow

### Administrator operations

- create/edit competition;
- create/edit teams;
- activate/deactivate team;
- update team performance order;
- maintain Judge assignments;
- activate/deactivate Judge accounts;
- activate an approved scoring configuration.

### Invariants

- competition fields remain stored centrally;
- team order is persisted independently of Judge form state;
- team and Judge display-number uniqueness scope remains unresolved;
- team-order changes require audit context;
- inactive teams are not implicitly deleted or purged.

### Team-order changes

The domain must preserve:

- before and after order;
- target competition/team;
- Administrator actor;
- timestamp and correlation ID;
- success/failure outcome.

D-03 governs whether Judge form access is strict or free-selection. It does not permit changing the stored official order outside Administrator authorization.

## 5. Judge Scoring Workflow

```mermaid
sequenceDiagram
  participant J as Judge
  participant API as Application Service
  participant SF as ScoringForm
  participant FS as FinalSubmission
  J->>API: open own form
  API->>SF: create/reconcile server draft context
  J->>API: save criterion values + revision
  API->>SF: validate ownership, scale, state, revision
  SF-->>API: acknowledged revision
  J->>API: final submit + idempotency key
  API->>API: validate completeness and ownership
  API->>FS: atomic snapshot/submission
  FS-->>API: accepted or existing result
  API-->>J: explicit server result
```

### Open form

The server creates or reconciles a form only for:

- active authenticated Judge;
- active JudgeAssignment;
- matching competition;
- matching team;
- allowed form state.

When a form is created, it holds a direct immutable reference to the exact ScoringConfiguration version active at that time. The direct foreign-key relationship is the conceptual persistence model. The pin is authoritative for both the existing draft and final submission, and activating a new version does not alter existing forms.

If configuration version 2 is activated while a form pinned to version 1 remains in progress:

- the existing form remains pinned to version 1;
- no existing draft criterion set or draft value is silently remapped;
- draft validation loads version 1;
- final submission validates and snapshots version 1;
- new forms use version 2.

Configuration activation does not define reassignment or migration of existing forms.

### Save draft

Each acknowledged draft update atomically:

- verifies form state and expected revision;
- validates criterion membership against the configuration pinned to the form;
- validates exactly the approved score scale;
- persists current criterion values;
- increments form revision;
- records acknowledgement time;
- emits optional draft audit context.

A stale revision is rejected. A stale update must not silently overwrite a newer version.

Draft values do not change the final submission until final acceptance.

### Submit final

In a serialized form-level transaction, the domain service executes this order:

1. authenticate the request;
2. authorize the Judge and verify form ownership and active assignment;
3. acquire the form-level lock or equivalent serialization mechanism;
4. reconcile an existing accepted submission and idempotency record by `(formId, idempotencyKey)`;
5. for an exact retry, compare the deterministic request fingerprint derived from submitted revision and scoring payload and return the existing result;
6. reject key reuse with a changed fingerprint;
7. reject a different key after an accepted submission;
8. only when no accepted submission exists, validate state, pinned configuration, expected revision, completeness, criterion mapping, and approved score values;
9. atomically create immutable snapshots, create the FinalSubmission and idempotency record, and transition the form to Completed.

The reconciliation step precedes a Completed-state rejection. Authorization and ownership remain mandatory on retries. No retry or concurrent request may create a second accepted final submission.

The request fingerprint is semantically based on the submitted revision and scoring payload. The architecture does not prescribe an arbitrary hashing algorithm.

| Situation | Domain outcome |
|---|---|
| Same form/key/fingerprint | Return accepted FinalSubmission |
| Same form/key/different fingerprint | Conflict |
| Accepted submission/different key | Conflict |
| No accepted submission/valid request | Accept exactly once |

## 6. Concurrency and Retry

### Draft concurrency

Form-level revision is the expected optimistic-concurrency mechanism. Each successful acknowledged draft update increments revision. Concurrent requests are serialized in one transaction or rejected if stale.

### Final submission concurrency

The form lock, form/submission uniqueness, and `(formId, idempotencyKey)` idempotency reconciliation prevent duplicate accepted results. A repeated identical key and matching request fingerprint returns the accepted existing result even if the form is already Completed. Reuse with a changed fingerprint or use of a different key after acceptance is a Conflict and never overwrites or replaces the existing submission.

### Response loss

After the client loses a response:

- it may retry by querying/reconciliation and submitting the same idempotency context;
- the server re-applies authentication, authorization, ownership, and form locking;
- it must not infer Completed or Failed solely from transport loss;
- processing is not a business state;
- a different key may not create another accepted submission for a Completed form.
- retry identity includes the same form, key, submitted revision, and scoring payload fingerprint.

## 7. Correction and Effective-Result Workflow

Correction is not modeled as a single persistent lifecycle with `Proposed`, `Rejected`, `Recorded`, and `Effective` states.

The separate concepts are:

- **Correction command outcome:** an invalid request is rejected as a command outcome; a valid accepted command is recorded.
- **Immutable correction record:** an accepted Administrator correction creates a new append-only `ScoreCorrection` record. No accepted record has a mutable lifecycle state.
- **Effective-result projection:** `EffectiveCriterionValue` or an equivalent read model derives the current value from the immutable submitted snapshot and the ordered accepted corrections.

Every later accepted correction creates another immutable record. The original snapshot and previously accepted correction records remain unchanged.

### Correction command

An Administrator:

1. selects competition/team/Judge/submission/criterion;
2. views original and current effective value;
3. enters a valid score;
4. enters a mandatory reason;
5. confirms.

The transaction:

1. revalidates Administrator role;
2. locks/reads the submission and latest effective state;
3. verifies criterion and value validity;
4. allocates the next server sequence;
5. appends the immutable correction;
6. derives the next effective value;
7. appends or correlates the audit event;
8. acknowledges the effective state.

No correction replaces `submittedValue`.

### Effective projection

The effective read model starts from the snapshot and applies corrections in server sequence. Secretary and export reads use current effective values. Administrator history reads remain available.

The Competition Secretary must not receive correction history under the approved D-05 baseline.

### Export consistency

One export operation reads a consistent database snapshot containing the relevant competition, teams, forms, submissions, corrections, effective results, and configuration references. It resolves every form through its own direct pinned ScoringConfiguration version and uses the current effective result for each applicable FinalSubmission.

The export preserves the relationship between an effective result and the configuration version used by its form. It must not silently substitute the currently active configuration or assume that all forms in a competition use the same version.

Snapshot consistency is an architectural requirement for one export operation. Historical export-artifact reproducibility and long-term retention are unresolved policy/design concerns and must not be inferred from snapshot consistency.

### Correction sequence scope

Correction sequence numbers are scoped per FinalSubmission:

- each FinalSubmission has its own independent sequence;
- the first accepted correction is sequence `1`;
- subsequent accepted corrections increment within that FinalSubmission;
- the correction transaction locks/serializes the submission and effective state before allocating the next sequence;
- `[finalSubmissionId, sequence]` uniqueness and the submission/effective-state lock prevent duplicate sequence numbers under concurrency;
- correction records remain append-only, and the original FinalSubmission and CriterionSnapshots remain immutable;
- EffectiveResult is a derived/current projection and must not replace or alter correction history.

## 8. Audit and Sensitive Events

Audit boundaries are explicit:

- `AuditEvent` is an immutable, append-only business/security record;
- `DraftCriterionValue` contains only the current acknowledged server draft values;
- `ScoringForm.revision` is the optimistic-concurrency counter;
- optional draft revision history is not part of the baseline persistence model and must not be inferred from `AuditEvent`.

The baseline audit policy is:

| Operation | Policy |
|---|---|
| Draft creation | Required |
| Routine acknowledged draft value updates | Policy-dependent |
| Final submission | Required |
| Rejected mutation against a Completed form | Required |
| Score correction | Required |
| Team-order changes | Required |
| ScoringConfiguration activation | Required |
| Sensitive account/session operations | Required |
| Export operations | Required |
| Audit-log review/access | Required |

Routine draft updates must not automatically imply indefinite immutable score-history retention. Optional draft revision/history retention is separate from AuditEvent. D-09 audit retention remains unresolved; no duration or artifact policy is invented.

A legitimate idempotent replay is not a rejected mutation and must not emit a rejected-attempt audit event. It is resolved by returning the previously accepted FinalSubmission.

A conflicting or prohibited mutation against a Completed form must be rejected and generate an immutable AuditEvent. This includes a changed fingerprint under the same key and an accepted submission under a different key. The rejected business transaction must not be relied upon to preserve an audit record written only inside that transaction if the transaction rolls back.

The durable strategy is an independent audit transaction or equivalent outbox/append operation committed separately from the rollback of the rejected business operation. The AuditEvent remains append-only and protected; this policy does not establish D-09 retention.

Audit events include actor, action, target, outcome, timestamp, competition/team context, old/new values where applicable, reason, and correlation ID. Credentials, raw tokens, and token hashes must never be audit payload fields.

Append-only protections must exist in PostgreSQL and be enforceable despite ordinary application-role misuse. Audit visibility itself should be restricted and, where practical, recorded.

## 9. Open Decision Dependencies

### D-01: Criterion distribution

Blocks:

- final 24-criterion form;
- D-01-dependent configuration records;
- UI section layout;
- final export scoring-detail fields;
- completeness validation's exact required criterion set.

### D-02: Formula, precision, and rounding

Blocks:

- Judge total calculation;
- effective totals;
- Secretary total views;
- export decimal precision;
- score calculation tests and examples.

It must not be guessed from the permitted scale or "total score."

### D-03: Team-order enforcement

Blocks:

- server team availability rule;
- whether all teams can be selected freely;
- whether an incomplete sequence is permitted;
- final Judge navigation behavior.

The stored official order and displayed list can be designed now, but strictness/free-selection must remain policy-neutral.

### D-07

Blocks production session timeout values. Session inactivity metadata can be modeled now.

### D-08

Blocks production failed-login thresholds and lockout implementation.

### Approved baseline constraints

- D-04 remains approved: only the Administrator may correct submitted scores.
- D-05 remains approved: Competition Secretaries cannot access correction history.

These are not open decisions. No exception or delegation is approved.

### D-06/D-09/D-10/D-11

- D-06: retention/deletion/archival behavior.
- D-09: audit retention.
- D-10: recovery, RTO/RPO, pending-state handling.
- D-11: local draft persistence, account switching, and offline behavior.

## 10. Risks

| Risk | Required control |
|---|---|
| stale draft overwrite | form revision and atomic expected-revision update |
| duplicate submission | form/submission uniqueness plus idempotency key |
| response-loss ambiguity | reconciliation read and server authority |
| Judge cross-score access | server role and resource projection checks |
| correction race/lost update | server sequence and effective-state transaction lock |
| correction silent overwrite | append-only record and effective-before/after |
| Secretary mutation/history bypass | role capability deny and route/service boundary |
| direct database manipulation | existing PostgreSQL runtime/migration privileges |
| D-01/D-02 assumptions | block final implementation until stakeholder approval |
| D-03 misuse | keep policy as unresolved dependency |

## 11. Architecture Status

**Approved for architecture:** all stable aggregates, states, ownership boundaries, concurrency concepts, append-only history, and effective read model.

**Approved with conditions:** final criterion enforcement depends on D-01, total/formula enforcement depends on D-02, and final team-selection enforcement depends on D-03. These decisions do not block Competition CRUD, Team CRUD, official team-order storage, Judge assignment, or generic configuration-versioning infrastructure.

**Rejected:** invented scoring rules, invented competition lifecycle, authority beyond Administrator correction, and server-confirmed behavior inferred from local UI state.
