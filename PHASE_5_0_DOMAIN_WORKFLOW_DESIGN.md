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

When a form is created, it is pinned to the configuration version active at that time. The pin is the authoritative configuration reference for both the existing draft and final submission. It must be stored as a form/configuration relationship in future implementation.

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

Before submission, the domain service verifies:

- active session/role/assignment;
- form In Progress;
- configuration version pinned to the form;
- all required criteria have exactly one permitted value;
- no completed form is being changed;
- idempotency key is valid for the form;
- no conflicting accepted submission exists.

On acceptance:

- create immutable snapshots;
- mark form Completed;
- set immutable final-submission reference;
- preserve submitted timestamp;
- derive or seed effective values;
- emit final/audit events.

No formula or total may be calculated until D-02.

## 6. Concurrency and Retry

### Draft concurrency

Form-level revision is the expected optimistic-concurrency mechanism. Each successful acknowledged draft update increments revision. Concurrent requests are serialized in one transaction or rejected if stale.

### Final submission concurrency

The form unique identity and submission unique constraints prevent duplicate accepted results. The idempotency key resolves repeated identical requests. Repeated conflicting requests do not update the completed result.

### Response loss

After the client loses a response:

- it must query/reconcile server form state;
- it must not infer Completed or Failed solely from transport loss;
- processing is not a business state;
- it may retry only with the same idempotency context.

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

### Correction sequence scope

The existing `ScoreCorrection` persistence model uses `finalSubmissionId` as the entity context and a unique `[finalSubmissionId, sequence]` constraint. This provides sufficient justification to recommend **per-final-submission** sequencing:

- PostgreSQL uniqueness is naturally scoped to the submission;
- the transaction can lock the submission and then allocate the next sequence;
- concurrent corrections are serialized against the same immutable submitted result;
- effective replay is deterministic for all criteria in that submission;
- audit correlation can reference the submission, sequence, effective-result version, and correction record.

A per-form scope would be equivalent for the current one-submission-per-form model, but it is less direct and would require form-to-correction locking instead of the existing submission context. The existing model already supports one immutable submission per form, so changing sequence scope is not necessary for this architecture.

This recommendation is technical, not a stakeholder policy decision. If the data model later permits more than one final submission per form or correction entities for other result types, sequence scope must be reviewed.

## 8. Audit and Sensitive Events

Audit boundaries are explicit:

- `AuditEvent` is an immutable, append-only business/security record;
- `DraftCriterionValue` contains only the current acknowledged server draft values;
- `ScoringForm.revision` is the optimistic-concurrency counter;
- optional draft revision history is not part of the baseline persistence model and must not be inferred from `AuditEvent`.

Audit events should be created through one trusted audit application service for:

- login success/failure;
- logout and session replacement/revoke/expiration;
- account activation/deactivation;
- competition/team/assignment changes;
- team order changes;
- draft acknowledgement;
- rejected completed-form mutation;
- final submission;
- correction;
- export;
- audit review.

The existing Security Requirements identify draft creation and updates as audit candidates "where required." Minimum audit evidence for this workflow should include final submission, rejected completed-form mutation, correction, team-order changes, configuration activation/assignment, and sensitive authorization/account/session events. Routine draft value changes are current draft state, not immutable score history; they may be separately audited if operational traceability is formally selected, but neither draft retention nor draft history retention should be invented as D-09 policy.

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

**Approved with conditions:** implementation of final workflows depends on D-01/D-02/D-03 and affected operational decisions.

**Rejected:** invented scoring rules, invented competition lifecycle, authority beyond Administrator correction, and server-confirmed behavior inferred from local UI state.
