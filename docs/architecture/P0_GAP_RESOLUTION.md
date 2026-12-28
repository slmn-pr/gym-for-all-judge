# P0 Domain Model Gap Resolution

## Purpose

This document resolves the five P0 design gaps identified in
[DOMAIN_MODEL_VALIDATION.md](DOMAIN_MODEL_VALIDATION.md) at the architectural
level. It does not implement business logic or choose unresolved stakeholder
policy values.

Each proposal is classified as:

- **Approved requirement:** directly required by the PRD, security requirements,
  or traceability matrix.
- **Technical design recommendation:** a technical mechanism that protects an
  approved requirement without adding a business rule.
- **Stakeholder-dependent:** blocked by D-01 through D-11 or another
  requirement decision.

## P0-01: Immutable Criterion Snapshots

### Requirement basis

- PRD 6.1-6.3: approved four sections, subcriteria, permitted values, and total
  rules.
- PRD 7.3: final submission snapshot behavior and server acceptance.
- Security 7.2-7.3: completed form immutability and server-side validation.
- Security 8.2-8.3: original submission and correction history remain traceable.
- RTM SCORE-01 through SCORE-03 and CORR-03.

### Snapshot concepts

**Classification:** approved requirement plus technical design recommendation.

The final submission should own an immutable snapshot containing:

- final submission identifier;
- scoring form identifier;
- immutable configuration version identifier;
- competition, team, and judge/assignment identifiers;
- for each required criterion:
  - criterion identifier;
  - criterion display name or a historical name reference;
  - section identifier or historical section reference;
  - criterion display order;
  - required status;
  - permitted-value scale reference;
  - submitted value;
- final submission timestamp;
- idempotency key/reference;
- server-accepted status.

A total snapshot or stored calculation result is optional only if D-02 is
approved. The formula, formula version, precision, and approved calculation
output must be retained together if totals are stored.

### Ownership and references

`ScoringForm` owns the current draft and lifecycle state. `FinalSubmission`
owns the immutable accepted snapshot. `FinalCriterionSnapshot` is owned by
`FinalSubmission`; it must not be owned or modified by
`ScoringConfiguration`, `ScoringSection`, or `ScoringCriterion`.

Immutable snapshots should reference stable internal IDs for the form,
configuration, section, criterion, competition, team, and judge assignment.
Display names may be copied into the snapshot or separately resolved from an
immutable configuration snapshot. The latter is preferable for historical
reconstruction.

### Creation timing

**Classification:** directly supported by approved submission requirements.

At the atomic final-submission transaction:

1. validate active session and role;
2. validate the form is In Progress;
3. validate judge, competition, team, assignment, and form relationships;
4. verify the scoring configuration version;
5. verify that every required criterion has exactly one permitted value;
6. create immutable final criterion snapshots;
7. create or resolve the single final submission;
8. transition the form to Completed;
9. append the successful submission audit event.

The snapshot must be created only after server acceptance. A click or client
retry must not create a server-confirmed snapshot.

### Protection against later configuration changes

**Classification:** technical design recommendation.

Later changes to a scoring configuration must create a new configuration
version. Existing forms and submissions must continue to reference their original
configuration version.

The system must not:

- rewrite historical snapshot names or values;
- re-map old criteria to a later distribution;
- change an existing submitted value based on a later scale or formula;
- allow a later configuration edit to silently change an accepted total.

The exact scoring configuration mapping remains blocked by D-01. The formula
and precision remain blocked by D-02.

## P0-02: Correction Sequencing

### Requirement basis

- PRD 9.1-9.4: Administrator-only correction, mandatory reason, history,
  effective result propagation.
- Security 8.1-8.3: immutable correction records and reconstructable history.
- RTM CORR-01 through CORR-04.

### Correction sequence

**Classification:** technical design recommendation.

Each accepted correction must have:

- immutable correction identifier;
- correction sequence within its final submission or scoring form;
- final submission and form references;
- configuration, criterion, and field references;
- previous effective value;
- new effective value;
- mandatory reason;
- Administrator actor ID;
- server timestamp;
- request/correlation ID;
- effective-result version.

The sequence should be assigned by a server transaction, not by a client clock
or client-supplied number. If monotonic numbering is unavailable as a database
sequence, the transaction must use an equivalent server-ordered append key.

### Ordering and relationship

**Classification:** directly supported plus technical ordering recommendation.

For a submission:

```text
original submission
  -> correction sequence 1
  -> correction sequence 2
  -> correction sequence N
```

Correction 1's previous effective value equals the original submitted value.
Each later correction's previous effective value equals the previous accepted
correction's new effective value for the same field.

Corrections apply to immutable submission fields. They must not replace or delete
the original criterion snapshot.

### Effective-result derivation

**Classification:** approved behavior with formula-specific dependency.

The effective result is derived by replaying accepted corrections in server
sequence for the target field.

For each criterion field:

```text
effective value = latest accepted correction.newEffectiveValue
                  for the final submission and criterion field
                  if one exists
                  otherwise original submission snapshot value
```

The current effective total is derived from the effective criterion values using
the approved formula and formula version from D-02. The formula must not be
invented in this design.

### Concurrency protection

**Classification:** technical design recommendation.

Corrections for the same submitted field must be serialized. A correction
request must verify:

- Administrator role and authorization;
- target submission exists;
- target form and criterion are valid;
- target correction baseline equals the latest accepted effective value;
- reason is present;
- new value belongs to the approved scale/configuration;
- no conflicting correction changed the field after the request began.

The correction and effective-result version update must be a single atomic
transaction. A conflicting request must be rejected or return a stale/conflict
result; it must not silently overwrite a prior correction.

### Invalid corrections

The following are design-level invalid cases:

- unauthorized actor;
- missing reason;
- unknown or mismatched submission/field;
- value outside the approved scale;
- stale effective-value baseline;
- concurrent conflicting correction;
- attempted correction of a non-final or mismatched form.

The detailed authorization policy remains D-04. Secretary correction access
remains D-05. Invalid requests should produce explicit failure outcomes and
audit events where the source requires sensitive activity traceability.

## P0-03: Database Uniqueness Constraints

The following constraints are integrity properties, not an instruction to create
the corresponding Prisma schema now.

| Constraint                             | Business purpose                     | Candidate unique key                                                               | Scope                                              | Classification                                                            | Dependencies                                                                                                      |
| -------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| One form per judge/team/competition    | Prevent duplicate judge forms        | `(competitionId, teamId, judgeId)` or `(competitionId, teamId, judgeAssignmentId)` | One competition, team, and judge identity          | Explicitly required: stable unique form identity; RTM SCORE-07            | Final model must decide whether JudgeAssignment or User is canonical.                                             |
| One accepted final submission per form | Prevent duplicate final results      | `(formId)` with accepted status                                                    | One scoring form                                   | Explicitly required: RTM SCORE-07 and Security 7.4                        | None                                                                                                              |
| Unique immutable submission snapshot   | Prevent duplicate snapshot rows      | `(finalSubmissionId, criterionId)`                                                 | One accepted submission                            | Technical recommendation                                                  | D-01 criterion identity                                                                                           |
| Idempotent final request               | Resolve repeated submission requests | `(formId, idempotencyKey)`                                                         | One form/retry operation                           | Explicitly required: PRD 7.4 and Security 7.4                             | Idempotency key contract must be approved or defined technically                                                  |
| Single active session per Judge        | Prevent a second valid session       | `(userId)` partial/conditional on active status                                    | One judge account                                  | Explicitly required: Security 5.1                                         | D-07 defines lifetime, not uniqueness                                                                             |
| Unique JudgeAssignment                 | Prevent duplicate assignment         | `(competitionId, judgeId)`                                                         | One competition and judge account                  | Technically proposed                                                      | Maximum-eight rule is approved as product scope, but exact assignment constraints remain implementation-dependent |
| Judge display number                   | Avoid ambiguous exports              | `(competitionId, judgeNumber)` if approved                                         | Competition scope                                  | Stakeholder-dependent                                                     | D-04/D-5 do not affect it; number uniqueness scope is unresolved                                                  |
| Team identity and display number       | Prevent ambiguous team records       | Internal ID unique globally; `(competitionId, teamNumber)` only if approved        | Global internal ID, contest-specific display scope | Internal ID technical recommendation; display scope stakeholder-dependent | Team number uniqueness scope is unresolved                                                                        |
| Official team order                    | Prevent duplicate positions          | `(competitionId, performanceOrder)`                                                | One competition                                    | Technically proposed                                                      | D-03 determines workflow but not the uniqueness of official order                                                 |
| Correction sequence                    | Deterministic history                | `(finalSubmissionId, correctionSequence)`                                          | One original submission                            | Technical recommendation                                                  | None                                                                                                              |
| One effective value per field/version  | Prevent ambiguous effective state    | `(finalSubmissionId, criterionId, effectiveResultVersion)`                         | One field/result version                           | Technical recommendation                                                  | D-02 formula and field scope                                                                                      |
| Audit event identity                   | Protect traceability                 | `(eventId)` and append-only storage                                                | Whole system                                       | Explicitly required: Security 9.2                                         | Retention D-09                                                                                                    |

### Integrity notes

- Internal immutable IDs should not depend on judge or team display numbers.
- Judge-number uniqueness must not be assumed global.
- Team-number uniqueness scope must be approved or can remain internal-ID-only.
- Partial unique constraints for active sessions are technical recommendations,
  but their purpose is directly required.
- Foreign-key or referential constraints are required between forms, competitions,
  teams, judge assignments, submissions, and corrections.

## P0-04: Draft Revision Semantics

### Requirement basis

- PRD 7.1-7.4: draft updates, in-progress state, stale-update protection.
- Security 7.1-7.4: server validation, revisions, and final lock.
- RTM SCORE-05 and SCORE-08.

### Revision model

**Classification:** approved requirement plus technical design recommendation.

Use one form-level revision counter for acknowledged server state:

- initialize to zero when a server-acknowledged draft is created;
- increment once for each successful accepted draft update;
- include the new revision in the acknowledgement;
- require the expected revision in each later update.

The design may use a complete draft-value payload or a set of criterion updates
within one transaction. The form-level revision must advance once per successful
acknowledged transaction.

The draft state is represented as current acknowledged values, not a complete
history of every draft change. Draft history retention remains operational and
is not required by the baseline.

### Update preconditions

An acknowledged draft update is accepted only when:

1. the request belongs to the active authenticated judge;
2. the judge role and form ownership are valid;
3. the form is In Progress;
4. the judge assignment and team belong to the competition;
5. the criterion is in the form's immutable configuration version;
6. the submitted value belongs to the approved scale;
7. the expected revision equals the current server revision.

### Conflict behavior

**Classification:** technical design recommendation.

When a revision mismatch is detected:

- reject the stale update;
- do not partially apply criterion values;
- return the current authoritative revision and acknowledged draft state;
- require the client to reconcile before retrying;
- record an operational/audit outcome where required.

Concurrent updates must not silently overwrite each other. The database update
must atomically verify form state and revision and then update values.

### Final submission interaction

**Classification:** approved requirement.

Final submission must atomically verify:

- form is In Progress;
- all required criterion values are valid and complete;
- current state has not been changed concurrently;
- no accepted final submission already exists.

The form then transitions to Completed and creates the immutable submission
snapshot.

After completion:

- draft updates are rejected;
- stale draft retries are rejected;
- repeated final-submission requests use the idempotency key and resolve to the
  existing accepted result.

### Persistence expectations

- Draft values should be server acknowledged before being treated as saved.
- Current draft values may be persisted as a form-owned current state.
- Local unsynchronized values are explicitly client state and are outside the
  server persistence model.
- No offline persistence behavior is specified or approved by this gap.
- D-11 remains unresolved and must not change server-authoritative revision rules.

## P0-05: Export Consistency

### Requirement basis

- PRD 12.1-12.4: three XLSX sheets, scope, official team order, decimal
  presentation, and effective corrected values.
- PRD 9.4 and Security 8.3: Secretary and exports use current effective results.
- RTM EXP-01 through EXP-03.

### Export consistency model

**Classification:** approved requirement plus technical design recommendation.

Every export operation should capture or query a consistent server state:

- export request ID;
- requesting actor and role;
- scope: full competition, team, or judge;
- competition ID;
- export timestamp;
- scoring configuration version references;
- team order snapshot or ordered query;
- correction/effective-result version reference;
- final submission IDs included;
- consistency state or database snapshot identifier.

The export must use the latest accepted effective values at the snapshot point.
It must not combine criterion values and totals from different correction
versions in the same export.

### Snapshot versus live view

**Classification:** technical design recommendation.

A live consistent view is sufficient for baseline exports if the database query
and export generation are isolated to one consistent read transaction or a
materialized export read model.

A separate persisted export snapshot or artifact is not required by the current
source documents. It becomes relevant only if reproducibility of a historical
export is approved.

### Version references

The export should include internal version references sufficient for auditing,
even if they are not displayed in every XLSX sheet:

- final submission ID;
- form revision/version;
- scoring configuration version;
- effective-result version;
- latest correction sequence, if any.

### Corrections after export

**Classification:** technical design recommendation.

A correction completed after an export must not rewrite the generated export
file. It changes later exports and effective result views.

If a historical export snapshot is retained, it remains traceable to the
correction version used at generation time. If only an audit record is retained,
the record should identify the export scope and versions used so the export can
be audited against later server state.

No export or correction retention policy is introduced.

### Reproducibility

**Classification:** stakeholder-dependent if the requirement means byte-for-byte
or historical replay reproducibility.

The approved requirement requires the export to contain current effective
corrected values when generated. It does not explicitly require:

- preservation of the old export after later corrections;
- regeneration of identical file bytes;
- archival of generated artifacts;
- reproducibility after scoring configuration changes.

Historical export reproducibility would require a separate stakeholder decision
and may require snapshot artifacts or an export snapshot policy.

### Audit traceability

**Classification:** directly supported for practical export logging.

Data export events should include the export request ID, actor, scope,
timestamp, outcome, and relevant result/configuration/correction versions
where practical. Export logging must not expose judge data to unauthorized users
and must not expose session credentials or secrets.

## Lifecycle Simplification

### Competition

The source documents do not approve Planning, Active, Closed, Archived, or
Cancelled as domain states.

**Recommendation:** do not model a business competition lifecycle in Phase 2.
Competition creation and Administrator editing remain stable operations.
Retention and archival remain D-06 operational decisions.

Competition may have a future approved lifecycle, but it must be added through
a requirement change. Technical implementation statuses for access or jobs must
not be presented as competition business states.

### JudgeAssignment

The source documents require assignment and account activation/deactivation,
not separate assignment suspension or removal states.

**Recommendation:** model JudgeAssignment as active/inactive only:

- Assigned/Active: active assignment;
- Inactive: Administrator deactivated assignment.

Account lifecycle remains separate:

- Active;
- Deactivated.

The proposed Assigned, Suspended, and Removed states are removed as unsupported
business lifecycle states.

### Technical versus business state separation

Business states:

- ScoringForm: Not Started (derived), In Progress, Completed.
- Session: server validity status.
- User: Active or Deactivated.
- JudgeAssignment: Active or Inactive.

Technical states or API outcomes:

- Draft Pending Sync;
- Submission Processing;
- Submission Accepted;
- Submission Rejected;
- Export Requested/Generated/Failed.

Technical states must be presented accurately as client or API processing
states and must not be confused with server-confirmed competition, scoring, or
submission state.

## P0 Resolution Summary

| Finding                     | Resolution status                 | Remaining blocker                                         |
| --------------------------- | --------------------------------- | --------------------------------------------------------- |
| P0-01 immutable snapshots   | Resolved at design level          | D-01 and D-02 for configuration/formula details           |
| P0-02 correction sequencing | Resolved at design level          | D-04 and D-05 authorization/history policy                |
| P0-03 database uniqueness   | Resolved with a constraint matrix | Judge/team number scope and assignment canonical identity |
| P0-04 draft revisions       | Resolved at design level          | D-11 must not alter the server revision model             |
| P0-05 export consistency    | Resolved at design level          | Historical export reproducibility and D-10/D-09 policies  |
