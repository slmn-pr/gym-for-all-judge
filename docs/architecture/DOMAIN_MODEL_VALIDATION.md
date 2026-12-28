# Domain Model Validation

## 1. Executive Assessment

**Overall result:** The proposed domain model is a safe conceptual starting point
and accurately preserves the major approved requirements. Its separation of
draft state, final submission, corrections, audits, and effective read models is
consistent with the PRD and security requirements.

**Readiness:** **Architecturally resolved for P0 design gaps and ready for
stakeholder review, but not ready for implementation.** The P0 findings are
resolved in [P0_GAP_RESOLUTION.md](P0_GAP_RESOLUTION.md). D-01 through D-11
and the remaining identified policy decisions still require stakeholder approval.

### P0 Resolution Status

| P0 finding                          | Status       | Design resolution                                                           |
| ----------------------------------- | ------------ | --------------------------------------------------------------------------- |
| P0-01 Immutable criterion snapshots | **Resolved** | Final submission owns configuration-versioned immutable criterion values    |
| P0-02 Correction sequencing         | **Resolved** | Corrections use server sequencing and effective-before/effective-after data |
| P0-03 Database uniqueness           | **Resolved** | Required and proposed uniqueness/integrity constraints are documented       |
| P0-04 Draft revisions               | **Resolved** | Form-level server revisions and stale-update rejection are specified        |
| P0-05 Export consistency            | **Resolved** | Exports use a consistent versioned effective-result view                    |

### Strong Areas

- Final submissions are separated from drafts.
- The unique identity of a scoring form is based on competition, team, and judge.
- Completed forms are identified as immutable to judges.
- Final submission is modeled as idempotent.
- Administrator-only score corrections are preserved as the baseline.
- Original submissions and correction history remain separate from effective results.
- Role visibility and server-side authorization are clearly required.
- Database access is kept behind backend abstractions.

### Required Before Implementation

1. Specify immutable submitted criterion-value snapshots and scoring-configuration
   versions.
2. Add explicit correction ordering and effective-before/effective-after data.
3. Specify database uniqueness and transaction boundaries for forms, submissions,
   sessions, and corrections.
4. Define a concrete revision model for individual draft criterion values.
5. Add export snapshot or consistency requirements.
6. Remove or clearly label proposed lifecycle states that are not present in the
   approved requirements.

## 2. Requirements Coverage Matrix

### Identity, Roles, and Sessions

| Source requirement                   | Domain concept                                  | Coverage                       | Ambiguity or dependency                                                                                                                  |
| ------------------------------------ | ----------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| PRD 4.1-4.4; Security 3-4; AUTH-01   | User, Role, JudgeAssignment                     | **Full**                       | Judge number uniqueness and competition scope need approval or explicit identity design                                                  |
| Security 4.1                         | Account activation and dedicated judge accounts | **Full**                       | Account deletion behavior is listed in audit requirements but is not a confirmed lifecycle baseline                                      |
| Security 4.2                         | Authentication credential reference             | **Partial**                    | Credential storage is infrastructure-controlled and must not enter the domain model; no technical secret model is required in this phase |
| Security 4.3; AUTH-05                | Failed-login events and configurable protection | **Full at domain level**       | D-08 defines threshold, duration, and recovery values                                                                                    |
| Security 4.4                         | Secure communication and secrets                | **Missing from domain design** | These are transport, infrastructure, and operational controls, not entities; they belong in implementation/security design               |
| Security 5.1-5.4; AUTH-02 to AUTH-04 | Session, SessionService                         | **Full**                       | D-07 defines timeout values; atomic replacement must be a database transaction or equivalent                                             |
| PRD 5.1; RTM AUTH-01                 | Assigned judges                                 | **Partial**                    | A fixed limit of eight is not represented by an explicit assignment invariant or approved competition rule                               |
| RTM AUTHZ-01                         | Role authorization policy                       | **Full**                       | Policy location is clear; concrete permissions remain represented in contracts/services                                                  |

### Competition and Team

| Source requirement    | Domain concept               | Coverage    | Ambiguity or dependency                                                                                                                             |
| --------------------- | ---------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| PRD 5.1; COMP-01      | Competition                  | **Full**    | Competition lifecycle states are not approved                                                                                                       |
| PRD 5.2; TEAM-01      | Team                         | **Full**    | Team number and uniqueness scope are not specified                                                                                                  |
| PRD 5.3; TEAM-02      | Team.performanceOrder        | **Full**    | D-03 determines whether completion is sequential or free selection                                                                                  |
| Security 9.1; TEAM-03 | Team order change audit      | **Full**    | Audit payload should include before and after order values                                                                                          |
| PRD 4.1               | Team activation/deactivation | **Partial** | The domain proposal has active/inactive status, but source does not define transition constraints or whether inactive teams can have existing forms |

### Scoring Structure and Submission

| Source requirement                | Domain concept                                         | Coverage              | Ambiguity or dependency                                                                                                |
| --------------------------------- | ------------------------------------------------------ | --------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| PRD 6.1; SCORE-01                 | ScoringConfiguration, ScoringSection, ScoringCriterion | **Partial**           | D-01 must provide the approved 24-criterion distribution                                                               |
| PRD 6.2; SCORE-02                 | Permitted score scale                                  | **Full**              | Scale is explicitly represented; implementation must validate decimal values exactly                                   |
| PRD 6.3; SCORE-03                 | Required criteria and completeness                     | **Partial**           | Required status and required-criterion snapshot are not explicitly tied to a scoring-form configuration version        |
| PRD 7.1; SCORE-04                 | Not Started, In Progress, Completed                    | **Full**              | Not Started should normally be a derived state rather than a separately persisted form                                 |
| PRD 7.2; SCORE-05                 | DraftSubmission                                        | **Partial**           | Individual criterion values, acknowledgement, and revision semantics need stronger specification                       |
| PRD 7.3-7.4; SCORE-06 to SCORE-08 | FinalSubmission, ScoringForm revision                  | **Partial**           | Submission snapshot, idempotency key, configuration version, and form uniqueness need explicit persistence constraints |
| PRD 6.3; SCORE-09                 | Scoring calculation policy                             | **Partial by design** | D-02 blocks formula and precision; no calculation is approved yet                                                      |

### Judge Access and Visibility

| Source requirement   | Domain concept                         | Coverage    | Ambiguity or dependency                                                                                   |
| -------------------- | -------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------- |
| AUTHZ-02; Security 6 | Judge isolation                        | **Full**    | Read-model and API filters must enforce ownership at every endpoint                                       |
| AUTHZ-03; Security 6 | Judge total and aggregate isolation    | **Full**    | No judge-facing contract may expose totals or aggregate results                                           |
| PRD 4.2, 4.4         | Own submitted criterion visibility     | **Partial** | The baseline matrix says "No by default"; ambiguity remains unless the product explicitly approves access |
| PRD 10.1-10.2        | Secretary status and submitted results | **Full**    | Status must be server-derived, not inferred from local state                                              |
| PRD 11.2             | Real-time status updates               | **Partial** | Transport is intentionally undecided and must not replace server authorization                            |

### Corrections, Audits, and Exports

| Source requirement                 | Domain concept                       | Coverage                                    | Ambiguity or dependency                                                                                    |
| ---------------------------------- | ------------------------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| PRD 9.1-9.3; CORR-01 to CORR-03    | ScoreCorrection                      | **Partial**                                 | Correction ordering and effective-before/effective-after values need explicit fields                       |
| PRD 9.4; CORR-04                   | EffectiveResult                      | **Full conceptually; Partial structurally** | Must define correction ordering and which original snapshot is corrected                                   |
| Security 8.3                       | Correction history for Administrator | **Full**                                    | Secretary history exposure remains D-05                                                                    |
| Security 9.1-9.3; SEC-01 to SEC-03 | AuditEvent                           | **Partial**                                 | Immutable append-only storage and actor snapshots need explicit persistence controls                       |
| PRD 12.1-12.4; EXP-01 to EXP-03    | ExportService and read models        | **Partial**                                 | Export consistency and snapshot behavior are not specified by the design                                   |
| PRD 13; Security 10; SEC-04        | Backup and recovery                  | **Missing from domain design**              | D-10 is operational and outside entities, but recovery behavior for pending submissions must be documented |

### Open Decisions

| ID   | Coverage                                        | Required change if not decided                               |
| ---- | ----------------------------------------------- | ------------------------------------------------------------ |
| D-01 | Partially represented by configuration entities | No implementation schema should be finalized                 |
| D-02 | Acknowledged as unresolved                      | No total calculation or precision implementation             |
| D-03 | Acknowledged; no rule imposed                   | Add only an approved policy reference when decided           |
| D-04 | Baseline Administrator-only rule represented    | Preserve this until formally changed                         |
| D-05 | Baseline Secretary no-history rule represented  | Do not expose correction history through Secretary APIs      |
| D-06 | Not modeled as a final lifecycle                | Keep archival/retention operational until approved           |
| D-07 | Session structure is policy-neutral             | Add configurable duration values only after approval         |
| D-08 | Audit/configurable control acknowledged         | No threshold or lockout duration should be hard-coded        |
| D-09 | Audit retention acknowledged                    | Retention and archival remain outside aggregates             |
| D-10 | Explicitly outside domain                       | Document RTO, RPO, backup, and pending-state recovery policy |
| D-11 | Client-only sync state acknowledged             | No offline persistence in the domain implementation          |

## 3. Aggregate and Consistency Review

### ScoringForm

**Assessment:** This is the correct aggregate root for draft and final-submission
operations.

**Strengths:**

- The identity tuple is judge, team, and competition.
- Draft and final states are separated.
- Revision control is recognized.
- Final submission is transactionally locked.

**Required additions:**

1. Add a stable form UUID independent of derived display fields.
2. Enforce a unique database constraint on `(competition_id, team_id, judge_assignment_id)` or `(competition_id, team_id, judge_id)`, depending on the final account/assignment model.
3. Validate the judge is assigned to the competition and that the team belongs to the same competition.
4. Validate the assignment is active and the judge account is active.
5. Store a scoring-configuration version with each form and final snapshot.
6. Store one immutable value per required criterion at final submission.
7. Store final submission request/idempotency identity and conflict state.
8. Prevent a completed form from receiving any criterion-update command.

**Transaction boundary:** Final submission, form state transition, immutable
snapshot creation, submission timestamp, and accepted audit event should be
atomic. A repeated identical idempotency key should resolve to the existing
accepted submission rather than execute an additional mutation.

**Concurrency risk:** Revision alone is not sufficient unless every draft
update atomically verifies the form state and exact expected revision. The
database must enforce the form uniqueness and one accepted final submission.

### Competition

**Assessment:** Competition is appropriately an independent setup aggregate.

**Required constraints:**

- Administrator-only creation and management.
- Competition, team, and judge assignments are internally consistent.
- Team and judge identities cannot silently move between competitions.
- Team order changes are audited.
- Operations must prevent approved judging work from being corrupted by
  team or competition mutation; the exact allowed mutation window is unresolved.

**Resolved in P0:** `DOMAIN_LIFECYCLES.md` no longer proposes Planning, Active,
Closed, Archived, or Cancelled competition states. Those names are not approved
business requirements.

### Team

**Assessment:** Team is appropriately independent from ScoringForm.

**Required constraints:**

- Team identity is immutable.
- Team number uniqueness scope is explicitly defined.
- Performance order is consistent with the official draw.
- Team order changes affect a stored sequence and create audit evidence.
- The active/inactive lifecycle must define whether existing forms remain
  readable or writable.

The source does not establish a team lifecycle, so activation/deactivation
semantics should remain a minimal status only.

### Session

**Assessment:** The aggregate is suitable for server-side revocation.

**Required constraints:**

- The single-active-session invariant applies to Judge accounts in the approved
  requirements, but session replacement can also be modeled safely for other
  accounts if requirements permit.
- Replacement of the prior session and creation of the new session must be atomic.
- A user request must validate account status, session status, and session
  lifetime.
- Logout, expiration, replacement, revocation, and account deactivation must
  produce one terminal session state.
- Session tokens must never be persisted or returned as domain audit values.

**Concurrency risk:** A unique-active-session constraint or transactional
replacement is required. A simple read followed by update can allow two sessions
to remain active.

### ScoreCorrection

**Assessment:** ScoreCorrection should be a separate append-only aggregate or
controlled append-only record, because it must not rewrite the final submission.

**Required additions:**

- Correction sequence number or timestamp plus a monotonic/database sequence.
- Target form, final submission, and criterion/field.
- Configuration/criterion identifier.
- Previous effective value.
- New effective value.
- Administrator actor.
- Reason and timestamp.
- Correlation/request identifier.
- Effective-result version after the correction.

Timestamp alone is not sufficient to define result order when corrections occur
concurrently or clocks are unreliable. An append sequence or transaction order
should be authoritative.

**Concurrency risk:** Two Administrator corrections to the same criterion must
serialize. The second correction must be based on the latest effective value,
and both must remain in history.

## 4. Correction and Audit Integrity

### Existing Coverage

The design includes every required correction field:

- Competition, team, and judge;
- criterion or field;
- previous value;
- new value;
- reason;
- Administrator identity;
- timestamp.

The model also identifies the original submission and effective result as
separate concepts.

### Missing Reconstruction Information

Add or preserve the following fields so a result can be reconstructed fully:

1. Immutable final-submission criterion-value snapshot.
2. Scoring configuration and criterion identifiers at submission time.
3. Final submission ID and form ID.
4. Monotonic correction sequence.
5. `effectiveBefore` and `effectiveAfter` values.
6. Explicit previous/new values for a corrected criterion.
7. Administrator actor snapshot or immutable actor ID.
8. Correction timestamp and server processing timestamp if timestamp semantics differ.
9. Request/correlation ID.
10. For a corrected total, the approved calculation context or formula version
    after D-02 is approved.

### Audit Requirements

AuditEvent is conceptually adequate. It should additionally distinguish:

- actor ID from actor display name;
- competition/team/target IDs;
- event and result outcome;
- correlation ID;
- previous and new values;
- correction reason;
- sensitive credential omission.

The design should require normal application operations and persistence
permissions to prevent edits/deletes. A database or operational append-only
control is preferable to application-only enforcement.

Successful and failed sign-in events, session replacement, draft saves,
final submissions, rejected completed-form updates, corrections, team/order
changes, account changes, permission changes, and exports are covered at a
conceptual level.

## 5. Data and Persistence Boundaries

### Persistence Boundaries

The separation of domain, repository interfaces, database adapters, and
contracts is appropriate.

The design should make the following conceptual persistence distinctions:

- `ScoringForm` aggregate: current state and revision.
- `FinalSubmission`: immutable snapshot.
- `DraftCriterionValue` or equivalent: current acknowledged draft values.
- `FinalCriterionValue` or snapshot: immutable accepted values.
- `ScoreCorrection`: append-only history.
- `AuditEvent`: append-only protected history.
- `EffectiveResult`: derived read model.
- `ExportRequest` and generated export: read/export artifact, not a business
  aggregate.

Not every concept needs a separate table, but each persistence boundary must
preserve snapshot and history semantics.

### Required Database-Level Constraints

The implementation design should explicitly plan for:

- Unique form identity for judge, team, and competition.
- Unique accepted final submission per form.
- Unique active-session constraint or equivalent transaction-safe replacement.
- Unique or immutable correction sequence per submitted result.
- Foreign-key consistency between form, judge assignment, competition, and team.
- Referential consistency between correction and final submission.
- Optimistic revision check on draft updates.
- Idempotency-key uniqueness and reconciliation to the existing result.
- Append-only or restricted mutation permissions for audit events.
- Team order uniqueness within a competition if the approved order is defined
  as one position per team.

The list is a set of integrity properties, not an implementation schema.

### Transaction Requirements

- Session replacement and invalidation.
- Draft creation/update.
- Final submission and form locking.
- Correction append and effective-result update.
- Team-order change and audit event.
- Export snapshot/query consistency.
- Audit event creation for trusted server operations.

### Export Snapshot

The export design needs to define that an export is generated from one
consistent server snapshot. It should include enough export context to
reconstruct:

- competition;
- team and judge scopes;
- team official order;
- scoring configuration version;
- current effective values;
- export timestamp;
- correction state at the time of export.

The source requirements require that exports use current effective results,
but they do not require long-term reproducibility of old exports. If
reproducibility is approved, preserve an export snapshot or secure artifact
reference. Otherwise, exports should at least represent one consistent database
view at generation time.

## 6. Lifecycle Review

### Scoring Form

**Status:** Valid and sufficiently complete for the approved requirements.

Initial states:

- Not Started is valid as a derived state or absent entity.
- In Progress is valid only after acknowledged server draft state.
- Completed is valid only after accepted final submission.

Allowed transitions:

- Not Started -> In Progress.
- In Progress -> In Progress.
- In Progress -> Completed.

Terminal state:

- Completed cannot return to In Progress or Not Started through judge operations.

Missing transition detail:

- How processing, response loss, reconciliation, and retry are represented.
- Whether repeated submission of an identical request returns Accepted or a
  reconciliation response.
- No Completed -> correction transition should mutate the form itself; corrections
  should create separate history.

### Competition

**Status:** Resolved in P0. Planning, Active, Closed, Archived, and Cancelled
are no longer modeled as competition business states. The source only defines
Administrator management and D-06 retention/archival.

### Team

**Status:** Active/inactive is reasonable for account-like management, but
active status and existing form behavior need approval.

No deletion or removal transition is documented in the source and should not
be assumed.

### Judge Assignment

**Status:** Resolved in P0. The lifecycle is limited to Active/Inactive.
The baseline requires assignment and account activation/deactivation, not
distinct suspended or removed assignment states.

Recommendation: model assignment as active/inactive only unless a stakeholder
explicitly requires suspension or removal workflows.

### User Account

**Status:** Active/deactivated is valid.

Missing behavior:

- reactivation rules;
- whether all sessions are revoked on deactivation;
- password and recovery lifecycle;
- sign-in lockout recovery.

These are covered by D-08 and security requirements but need implementation
policy approval.

### Session

**Status:** Lifecycle is valid and complete for baseline requirements.

Allowed terminal states:

- Replaced;
- Revoked;
- Logged Out;
- Expired.

A session must become invalid immediately on replacement or deactivation,
regardless of client refresh.

### Final Submission

**Status:** Processing and Rejected are proposed synchronization states.

The source requires explicit success/failure, idempotency, and reconciliation,
but a single approved final state is the only server-confirmed result. Processing
and Rejected should be API/client outcomes unless the implementation needs to
persist a server-side request state.

### Correction

**Status:** Proposed lifecycle is valid as an operation sequence:

- validate;
- authorize;
- append immutable history;
- produce effective result.

“Proposed” and “Effective” should not become persisted competition states.
The approved baseline is an explicit Administrator operation, not a correction
workflow state machine.

## 7. Missing Constraints and Design Gaps

### P0 Gaps Resolved

1. Immutable criterion snapshots are resolved conceptually in P0-01.
2. Correction sequencing is resolved conceptually in P0-02.
3. Database uniqueness and integrity properties are resolved in P0-03.
4. Form-level draft revision semantics are resolved in P0-04.
5. Consistent export state and version references are resolved in P0-05.

### High Severity

No P0 design gap remains open. The following additional issues remain:

1. **Judge and team number scope remains unresolved.**

### Medium Severity

6. **Judge and team number scope is unresolved.**  
   Internal IDs should remain stable; display numbers require uniqueness scope.

7. **JudgeAssignment validation is not explicit enough.**  
   Add checks for active assignment, active account, competition membership,
   and team membership.

8. **Former competition lifecycle proposal removed.**  
   Planning/Active/Closed/Archived/Cancelled are no longer modeled.

9. **Former JudgeAssignment lifecycle proposal simplified.**  
   Only Active/Inactive is modeled.

10. **Audit actor deletion/reassignment is not addressed.**  
    The audit should retain an immutable actor identity or actor snapshot.

11. **No explicit pending-submission recovery state.**  
    D-10 and server-failure behavior require a reconciliation policy.

### Low Severity

12. **Own submitted criterion visibility is ambiguous.**  
    The baseline is no by default, so the design should remain conservative.

13. **Draft history is optional.**  
    Operational traceability should define whether draft revisions are retained
    or only current draft state is stored.

14. **ExportRequest artifact retention is not specified.**  
    This is operational unless reproducible exports are approved.

## 8. Recommended Changes, Prioritized

### P0 – Resolved in design; implementation still blocked

1. Immutable criterion snapshots are defined in P0-01.
2. Scoring configuration versioning is defined for submission snapshots.
3. Form and accepted-submission uniqueness are defined in P0-03.
4. Monotonic form-level draft revision is defined in P0-04.
5. Correction sequence and effective-before/effective-after values are defined.
6. Atomic transaction boundaries are identified for submission and correction.
7. Consistent export version references are defined in P0-05.
8. Active-session replacement and uniqueness requirements remain in P0-03.

### P1 – Required before feature implementation

9. Define judge and team display-number uniqueness scope.
10. Add immutable actor identity data to audit events.
11. Define whether draft revision history is retained.
12. Add reconciliation behavior for response loss and server recovery.

### P2 – Process and policy hardening

13. Add approval records for D-01 and D-02 if configuration is versioned.
14. Define audit retention and append-only storage controls after D-09.
15. Define export artifact retention after D-10 or a separate export policy.

## 9. Decisions Requiring Stakeholder Approval

The following D-01 through D-11 decisions remain blocking or policy-dependent:

- D-01: exact criterion distribution.
- D-02: formula, precision, and rounding.
- D-03: strict sequential team judging or free selection.
- D-04: Administrator-only correction remains the baseline.
- D-05: Secretary correction-history access.
- D-06: competition retention and archival.
- D-07: session idle and absolute timeouts.
- D-08: failed-login threshold and lockout.
- D-09: audit retention.
- D-10: backup frequency, RTO, RPO, and recovery.
- D-11: offline draft persistence and account-switching behavior.

Additional decisions identified during validation:

- judge and team display-number uniqueness scope;
- exact allowed team activation/deactivation behavior;
- whether Not Started is derived or persisted;
- whether draft revisions are retained;
- whether exports are reproducible after later corrections;
- whether rejected submission attempts require persisted request state.

## 10. Final Readiness Assessment

### Readiness by Area

| Area                             | Assessment                                                                 |
| -------------------------------- | -------------------------------------------------------------------------- |
| Package and aggregate boundaries | Ready                                                                      |
| Competition and team concepts    | Mostly ready; lifecycle and number scope need clarification                |
| Judge assignment and session     | Ready conceptually; needs database uniqueness and transaction semantics    |
| Scoring form lifecycle           | Ready at state level; P0 snapshot and revision gaps resolved               |
| Final submission                 | Ready conceptually; implementation depends on D-01 and D-02                |
| Corrections                      | Ready conceptually; P0 sequence/effective-value gaps resolved              |
| Auditing                         | Ready conceptually; needs append-only and actor snapshot controls          |
| Export                           | Ready for consistent-read design; reproducibility remains policy-dependent |
| Backup/recovery                  | Requires D-10 and operational design                                       |
| Offline synchronization          | Awaiting D-11                                                              |

**Final verdict:** Preserve the existing architecture. The P0 design gaps are
resolved at the document level and should now be reviewed with stakeholders.
Implementation remains blocked until D-01 through D-11 and the additional
display-number, lifecycle, recovery, and export-policy decisions are approved.
