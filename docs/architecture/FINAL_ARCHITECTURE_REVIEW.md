# Final Architecture Consistency Review

## 1. Executive Assessment

**Overall result:** The architecture is internally coherent and provides a safe
conceptual foundation for database implementation planning. The P0 resolutions
close the identified snapshot, correction, uniqueness, revision, and export
consistency gaps.

The architecture is **ready for approval review**, but it is **not ready for
schema implementation** because D-01 through D-11 and several identity-policy
details remain unresolved. No unresolved decision should be filled in by an
implementation assumption.

### Key Strengths

- Approved requirements are cited consistently across the model and validation
  documents.
- The `ScoringForm` aggregate is the correct boundary for draft and final
  submission state.
- Immutable `FinalSubmission` snapshots are separated from mutable/effective
  views.
- Corrections are modeled as append-only history rather than overwrites.
- Server revision and idempotency concepts protect concurrent and repeated
  requests.
- Export data is tied to a consistent effective-result and configuration context.
- Competition and JudgeAssignment lifecycles no longer rely on unsupported
  business states.
- The package dependency direction prevents frontend and domain code from
  depending on Prisma or HTTP details.

### Residual Findings

1. Some lifecycle diagrams mix business states with technical/API outcomes.
2. The final-submission lifecycle permits a repeated accepted request to remain
   Accepted, while response-loss reconciliation must still be designed.
3. Judge and team display-number uniqueness remain unresolved.
4. Draft revision history is currently a technical option, not an approved
   retention policy.
5. Historical export reproducibility is explicitly unresolved.
6. D-01 and D-02 remain direct prerequisites for a final scoring schema and
   effective total implementation.

## 2. P0 Closure Status

| P0 finding                          | Closure assessment    | Cross-document consistency                                                                                                                                                                           |
| ----------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0-01 Immutable criterion snapshots | **Closed for design** | `DOMAIN_MODEL`, `DOMAIN_BOUNDARIES`, `P0_GAP_RESOLUTION`, and the validation report consistently describe `FinalSubmission`-owned immutable criterion snapshots and configuration version references |
| P0-02 Correction sequencing         | **Closed for design** | Correction history is append-only, ordered by server sequence, and derives effective values in original-to-latest order                                                                              |
| P0-03 Database uniqueness           | **Closed for design** | `P0_GAP_RESOLUTION` provides an explicit integrity matrix; it is consistently described as approved requirements plus technical recommendations                                                      |
| P0-04 Draft revisions               | **Closed for design** | Form-level revision, atomic expected-revision updates, stale rejection, and final-submission interaction agree across lifecycle and boundary documents                                               |
| P0-05 Export consistency            | **Closed for design** | The export design consistently uses a versioned effective result, configuration reference, and consistent server state                                                                               |

P0 closure means the architectural gaps are resolved, not that database
implementation details or stakeholder policies are approved.

### P0-01 Assessment

The snapshot model is consistent with the approved requirement to preserve
original submissions and the completed-form lock. It does not invent criteria
or formulas.

Criterion snapshots reference the immutable configuration version. Later
configuration edits must create a new version. D-01 and D-02 remain the only
score-definition blockers.

### P0-02 Assessment

The correction model is consistent with original-value preservation and effective
result propagation. It does not define an authority beyond the approved
Administrator-only baseline.

The server must assign correction sequence and effective-result versions.
Correction timestamps are additional audit information, not the sole ordering
mechanism.

### P0-03 Assessment

The uniqueness matrix distinguishes:

- requirements explicitly required by the approved documents;
- technical recommendations;
- stakeholder-dependent display-number scope.

The documents do not assume judge-number uniqueness is global. Team-number scope
is also not assumed global.

### P0-04 Assessment

The revision model is consistent with one acknowledged server draft revision
per successful form update. It does not require, infer, or implement offline
draft persistence.

The P0 report should remain authoritative for revision semantics. Draft history
retention remains a separate policy decision.

### P0-05 Assessment

The export design is consistent with Secretary and export access requirements
and effective corrected values. It distinguishes:

- a consistent export view;
- an optional persisted export snapshot;
- export audit traceability;
- historical reproducibility.

No retention or archival policy is introduced.

## 3. Cross-Document Consistency Findings

### Entities and Aggregate Boundaries

**Finding:** Consistent.

- `DOMAIN_MODEL.md` defines `ScoringForm`, `FinalSubmission`,
  `DraftSubmission`, `ScoreCorrection`, `EffectiveResult`, and `AuditEvent`.
- `DOMAIN_BOUNDARIES.md` assigns draft/final workflow to `ScoringForm`,
  immutable correction history to an append-only correction boundary, and
  effective values to a read model.
- P0-01 preserves the criterion snapshot with `FinalSubmission`, preventing
  later configuration changes from altering history.

No circular package dependency is introduced.

### Scoring Form Lifecycle and Operations

**Finding:** Mostly consistent, with one recommended cleanup.

`DOMAIN_LIFECYCLES.md` presents:

- Not Started;
- In Progress;
- Completed.

This matches the approved PRD state table. A second diagram also shows
`InProgress -> NotStarted` only for an explicitly approved rollback, but that
rollback is not approved. It should be described only as prohibited or removed
from the active transition diagram.

The P0 revisions agree that `Not Started` may be derived and need not be a
stored business entity.

### Final Submission Lifecycle

**Finding:** Technically consistent but needs state classification.

The final-submission lifecycle diagram includes Processing and Rejected states.
The approved requirements require explicit success/failure and reconciliation,
but they do not define persistent Processing or Rejected entities.

The P0 report appropriately classifies these as technical/API outcomes rather
than confirmed business lifecycle states. Future documentation should keep that
label explicit.

### Corrections and Effective Results

**Finding:** Consistent.

The original submission remains immutable. Corrections are ordered server-side
and effective values are derived by replay or latest correction lookup.

One implementation detail remains: correction sequence scope must be explicitly
selected as:

- sequence per final submission; or
- sequence per form.

P0-02 permits either conceptually, as long as ordering is deterministic and
reconstructable. The final model should use one defined scope before database
implementation.

The Administrator-only authorization policy remains D-04 and must not be
generalized. Secretary correction-history access remains D-05.

### Draft Revisions and Final Submission

**Finding:** Consistent.

The P0 report recommends form-level revision increments for successful server
acknowledgements. Final submission verifies the form state, complete values,
and concurrency state before creating the immutable snapshot.

There is no offline draft requirement in the P0 resolution. D-11 remains
unresolved and must not alter server-authoritative behavior.

### Configuration and Criterion Ownership

**Finding:** Consistent.

`ScoringConfiguration`, `ScoringSection`, and `ScoringCriterion` define
versioned configuration. `FinalSubmission` owns immutable snapshots of the
submitted criterion values and relevant configuration references.

The documents do not name the final criteria or formula. D-01 and D-02 remain
explicit blockers.

### Export Consistency and Result Versioning

**Finding:** Consistent with the current baseline.

The export must use one effective-result/configuration state and official team
order. It must not combine different correction or submission versions.

Corrections made after an export do not rewrite the generated result. Historical
reproducibility remains policy-dependent.

## 4. Remaining Policy Decisions

### Display-Number Uniqueness

**Classification:** stakeholder policy plus technical identity design.

The technical design is stable:

- use immutable internal IDs;
- do not expose display numbers as primary identities;
- determine uniqueness scope for judge and team numbers.

The stakeholder decision is whether display-number uniqueness applies globally,
per competition, or under another approved scope.

It must be resolved before final assignment and export constraints are selected.
It does not alter the P0 uniqueness requirements for internal form and
submission identities.

### Export Reproducibility

**Classification:** stakeholder policy, with a ready technical option.

The baseline approved behavior requires:

- export access by Secretary or Administrator;
- current effective corrected results;
- official team order;
- the approved sheet and field structure.

The following are not approved:

- retention of historical exports;
- byte-for-byte regeneration;
- historical replay after later corrections;
- export artifact retention;
- reproducibility after scoring configuration changes.

The technical design may use a consistent database read or a future persisted
snapshot. It should not implement artifact retention until stakeholders approve
the behavior.

### Draft Revision History and Retention

**Classification:** technical default plus stakeholder policy.

The concurrency mechanism can use a form-level revision counter and current
acknowledged criterion values. This is sufficient for stale-update protection
and does not require retaining every draft revision.

Stakeholders may decide whether to retain draft history for operational
traceability. Until then:

- retain only current acknowledged draft state;
- do not present draft values as final submissions;
- do not introduce local/offline persistence.

## 5. Implementation Readiness Matrix

| Domain concept                          | Readiness                           | Blocking decision or condition                                          |
| --------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------- |
| `User` and role value                   | Ready for implementation            | Authentication implementation is separate; no credentials in domain     |
| Judge account activation/deactivation   | Ready with operational policy       | D-08 password/recovery details; D-07 session values                     |
| `Session`                               | Ready with configurable behavior    | D-07 timeout values and D-08 recovery policy                            |
| `JudgeAssignment`                       | Ready with Active/Inactive model    | Canonical identity and competition-specific judge-number scope          |
| `Competition`                           | Ready with no invented lifecycle    | D-06 retention/archival; allowed editing window not specified           |
| `Team`                                  | Ready with required fields          | Display-number scope and inactive-team behavior                         |
| Team performance order                  | Blocked for workflow implementation | D-03 strict sequential or free selection                                |
| `ScoringConfiguration` structure        | Blocked for final configuration     | D-01 criterion distribution                                             |
| Permitted 0-1 scale                     | Ready for implementation            | Must validate exact approved scale values                               |
| `ScoringSection` and `ScoringCriterion` | Ready with deferred content         | D-01 names, display order, and section mapping                          |
| `ScoringForm` identity                  | Ready for implementation            | Canonical judge key and competition/team uniqueness scope               |
| `DraftSubmission` and revisions         | Ready for technical implementation  | D-11 must not add offline persistence                                   |
| Draft history retention                 | Blocked by policy                   | Stakeholder decision for retention, independent of revision concurrency |
| `FinalSubmission` and snapshot          | Ready after P0 design closure       | D-01 configuration and D-02 formula/precision                           |
| Final-submission idempotency            | Ready for implementation            | Idempotency key contract should be explicitly implemented and tested    |
| `ScoreCorrection`                       | Ready for implementation            | D-04 baseline remains Administrator-only                                |
| Correction history visibility           | Blocked for Secretary exposure      | D-05 determines correction-history access                               |
| Effective criterion result              | Ready for implementation            | Correction ordering and latest effective value                          |
| Effective total                         | Blocked                             | D-02 formula, precision, and rounding                                   |
| `AuditEvent`                            | Ready with persistence controls     | D-09 retention and append-only storage policy                           |
| Audit review                            | Ready for Administrator             | Ordinary edit/delete restrictions and access logging                    |
| Export read models                      | Ready with consistent-query design  | D-02 total precision and D-03 team order display                        |
| Historical export snapshot/artifact     | Blocked by policy                   | Stakeholder export reproducibility decision                             |
| Backup and recovery                     | Blocked                             | D-10 schedule, RTO, RPO, and pending-state policy                       |
| Offline draft behavior                  | Blocked                             | D-11 persistence and account-switching policy                           |
| Real-time update transport              | Ready for transport selection       | Must remain behind server authorization and validation                  |

## 6. Critical Risks

### High

1. **D-01 and D-02 block the scoring model.**  
   Database and UI implementation must not create final criteria or formulas.

2. **D-03 affects workflow usability.**  
   Strict sequential judging and free team selection require different allowed
   operations.

3. **Correction conflict handling is implementation-critical.**  
   Corrections must serialize and verify the latest effective value to prevent
   lost history or incorrect effective results.

4. **Final submission response loss can create reconciliation ambiguity.**  
   The implementation must use the server as the authority and an idempotency
   key to resolve retries.

5. **Judge isolation must be enforced by every read and mutation path.**  
   UI hiding is insufficient under AUTHZ-02 and AUTHZ-03.

### Medium

6. **Display-number scope is unclear.**  
   Implementation should rely on internal IDs and defer display-number uniqueness
   constraints.

7. **Draft revision history is not required by the baseline.**  
   A future persistence feature must not be mistaken for a completed result.

8. **Export consistency may be expensive at scale.**  
   A consistent read transaction or export read model should be selected later;
   neither is an approved product policy.

9. **Competition lifecycle should remain minimal.**  
   No planning, active, closed, archived, or cancelled state should be created
   without requirements approval.

10. **Audit append-only protection may require database or operational controls.**  
    Application-only restrictions may be bypassed by direct persistence access.

### Low

11. **Own submitted criterion visibility is ambiguous.**  
    The baseline should remain conservative: no by default.

12. **Historical export policy has no approved baseline.**  
    The design should preserve export audit context without artifact retention.

## 7. D-01 through D-11 Status

| Decision                          | Status                | Implementation impact                                   |
| --------------------------------- | --------------------- | ------------------------------------------------------- |
| D-01 Criterion distribution       | **Blocked**           | Cannot finalize scoring criteria/schema                 |
| D-02 Formula and precision        | **Blocked**           | Cannot calculate or expose totals                       |
| D-03 Team order enforcement       | **Blocked**           | Cannot define allowed team-selection workflow           |
| D-04 Correction authority         | **Baseline approved** | Administrator-only remains required; exceptions blocked |
| D-05 Secretary correction history | **Blocked**           | Do not expose history until approved                    |
| D-06 Competition retention        | **Blocked**           | No deletion or archival policy                          |
| D-07 Session timeout              | **Blocked**           | No production timeout values                            |
| D-08 Failed-login policy          | **Blocked**           | No threshold or lockout duration                        |
| D-09 Audit retention              | **Blocked**           | No retention/archival period                            |
| D-10 Backup/recovery              | **Blocked**           | No RTO/RPO or recovery procedure                        |
| D-11 Offline drafts               | **Blocked**           | No offline draft persistence                            |

## 8. Final Recommendation

**Recommendation:** approve the architecture for stakeholder review and block
database implementation until D-01 through D-11 are addressed as required.

The following areas are safe to proceed into schema or implementation planning
only after the applicable decisions are confirmed:

- package boundaries;
- role-neutral user and session concepts;
- active JudgeAssignment model;
- competition and team identity;
- form identity and server revision mechanics;
- immutable final submission snapshot structure;
- append-only correction history;
- effective criterion read models;
- export consistency and audit context.

Do not implement scoring criteria, scoring formulas, team-order enforcement,
offline drafts, correction delegation, Secretary correction history,
retention/deletion, or unresolved timeout/policy values.
