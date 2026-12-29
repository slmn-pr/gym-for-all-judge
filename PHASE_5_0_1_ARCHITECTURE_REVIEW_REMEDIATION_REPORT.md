# Phase 5.0.1 - Architecture Review Remediation Report

**Document status:** Remediation report
**Scope:** Documentation-only revision of the four Phase 5.0 architecture documents
**Implementation status:** No source code, database, Prisma, migration, API, or UI files were modified

## 1. Findings and Resolutions

| Finding | Resolution |
|---|---|
| D-04 and D-05 were incorrectly presented as unresolved in one or more Phase 5.0 documents | D-04 and D-05 are now documented as approved baseline constraints: only Administrators correct submissions, and Competition Secretaries cannot access correction history. They are excluded from open-decision registers. Any change requires formal PRD and Security Requirements changes. |
| Scoring configuration pinning was not explicit | ScoringForms must be pinned to the configuration version active when the form is created. Existing drafts remain pinned; activation of a new version does not remap or revalidate existing forms. New forms use the newly active version. |
| Draft and final validation could ambiguously use the latest active configuration | Every draft-save and final-completion validation now loads the form-pinned configuration. Final submission snapshots the pinned configuration version. The preferred direction is consistent across all four documents. |
| Existing Prisma schema lacks a direct form-to-configuration reference | This remains an explicit future implementation/schema prerequisite. The remediation does not change Prisma or invent a migration. |
| Correction state machine was too lifecycle-like | `Proposed`, `Rejected`, `Recorded`, and `Effective` are removed as a persistent correction lifecycle. Invalid requests are command outcomes, accepted corrections are immutable append-only records, and EffectiveResult is a derived projection. |
| Correction sequence scope was not explicit enough | The existing persistence model supports and the report recommends per-final-submission sequencing. Trade-offs for per-submission and per-form scope are recorded. |
| Business, client, and technical states could be conflated | The three state categories are explicitly separated: server lifecycle (`NotStarted`, `InProgress`, `Completed`), client synchronization (`PendingSync`), and technical request outcomes (`SubmissionProcessing`, `SubmissionFailed`). |
| Audit boundaries for drafts and revision history were unclear | AuditEvent, current draft values, revision, and optional draft history are now separate concepts. Existing audit requirements are distinguished from optional operational draft audit. |
| RTM classification was inconsistent for D-04/D-05 | D-04/D-05 were removed from open-decision matrices and added to approved-baseline sections. |
| Implementation/test claims could be interpreted too strongly | The documents retain existing capability descriptions but do not claim implementation or test verification for this phase. |

## 2. Documents and Sections Changed

### `PHASE_5_0_COMPETITION_SCORING_ARCHITECTURE.md`

Changed:

- unresolved-decision register;
- approved baseline constraints section;
- ScoringConfiguration pinning requirements;
- draft/final configuration validation;
- business/client/technical state separation;
- D-04/D-05 correction baseline;
- correction command/outcome distinction;
- implementation recommendation classification.

### `PHASE_5_0_DOMAIN_WORKFLOW_DESIGN.md`

Changed:

- stable workflow-state section;
- ScoringForm configuration pinning behavior;
- draft validation rule;
- correction state machine replacement;
- correction command/record/projection distinction;
- correction sequence-scope recommendation;
- audit boundary section;
- approved D-04/D-05 baseline section.

### `PHASE_5_0_API_AND_PERSISTENCE_DESIGN.md`

Changed:

- resource response state terminology;
- draft/final configuration-validation rules;
- configuration-pinning persistence prerequisite;
- correction sequence and audit-correlation section;
- audit-versus-draft-state boundary;
- correction transaction wording.

### `PHASE_5_0_REQUIREMENTS_TRACEABILITY.md`

Changed:

- D-04/D-05 removal from open-decision classification;
- approved-baseline constraints section;
- open-decision impact matrix;
- export and contradiction language;
- approved/conditional/rejected status wording.

## 3. Decisions Preserved

### Configuration behavior

- New forms use the active configuration version at creation.
- Existing forms remain pinned to their existing configuration version.
- Configuration activation does not silently remap existing drafts or create reassignment behavior.
- Drafts and final submissions validate against the form-pinned version.
- Final snapshots reference the exact pinned configuration.

No migration or reassignment policy was added.

### Correction behavior

- D-04: Administrator-only corrections are preserved.
- D-05: Competition Secretary correction-history denial is preserved.
- Invalid correction requests are command outcomes.
- Accepted corrections create immutable append-only records.
- Every subsequent accepted correction creates a new record.
- Correction sequence is deterministic and per-final-submission sequencing is recommended.
- EffectiveResult is derived from the original immutable snapshot and accepted corrections.

### State behavior

- `NotStarted`, `InProgress`, and `Completed` are server-authoritative business lifecycle states.
- `PendingSync` is client-only.
- `SubmissionProcessing` and `SubmissionFailed` are technical request outcomes.
- None of the client or technical states is stored as ScoringForm business state.

## 4. Remaining Open Technical Questions

The following technical design questions remain and are not stakeholder scoring decisions:

- explicit correction sequence scope must be finalized; per-submission is recommended but no code or schema change was made;
- whether `ScoringForm` will directly reference `ScoringConfiguration` or use an adjacent immutable form/configuration relationship;
- whether successful acknowledged draft updates retain only current values or optional historical revision data;
- correction effective-result version granularity;
- export consistency implementation mechanism;
- local draft persistence details under D-11;
- live HTTP route/E2E verification scope.

## 5. Remaining Stakeholder Decisions

Unresolved stakeholder decisions remain:

- D-01: exact 24-criterion distribution across four sections;
- D-02: formula, precision, and rounding;
- D-03: strict draw-order or free selection;
- D-06: competition retention and archival;
- D-07: session idle and absolute timeout;
- D-08: failed-login threshold and lockout;
- D-09: audit retention;
- D-10: backup frequency, RTO, RPO, and recovery ownership;
- D-11: offline draft persistence and account-switching behavior.

Display-number uniqueness and historical export reproducibility also remain unresolved technical-policy questions.

D-04 and D-05 are not included in this unresolved list.

## 6. Cross-Document Consistency Review

The corrected documents are consistent on:

- D-04 and D-05 as approved baseline constraints;
- form-pinned configuration versions;
- no remapping or reassignment of existing drafts;
- pinned configuration use for draft and final validation;
- exact pinned configuration snapshot for final submission;
- active version use only for new forms;
- correction command outcomes versus immutable correction records;
- effective-result projection derived from originals and corrections;
- per-final-submission sequence as the technical recommendation;
- separation of business, client, and technical states;
- separation of AuditEvent from current draft values and revisions;
- no D-09, D-10, or D-11 policy invention;
- no implementation or test verification claim.

No contradictory configuration behavior or D-04/D-05 classification remains in the four documents.

## 7. Implementation-File Confirmation

No implementation file was modified during this remediation.

No:

- application source code;
- Prisma schema;
- Prisma migration;
- API route;
- UI implementation;
- database configuration;
- authentication or authorization implementation;
- test code

was changed.

## 8. Documentation and Implementation Approval

### Documentation approval

**Approved for architecture documentation.** The Phase 5.0 architecture documents are internally consistent after remediation, preserve the mandatory baseline constraints, and explicitly leave open decisions unresolved.

### Implementation approval

**Not yet ready for unrestricted implementation.**

The architecture is ready for bounded implementation planning and for implementation of areas not blocked by D-01/D-02/D-03. Implementation should continue to wait for the affected stakeholder decisions and approved operational policies.

## 9. Final Recommendation

The Phase 5.0 architecture is **ready for implementation planning with conditions**, not implementation authorization for all workflows.

Planning can proceed for:

- competition and team administration;
- active/inactive Judge assignments;
- authentication and authorization integration;
- form identity and server revision behavior;
- form/configuration pinning design;
- final-submission idempotency and snapshot transactions;
- Administrator-only append-only corrections;
- effective-result projections;
- Secretary status/result reads;
- export read boundaries;
- audit integration.

Implementation of affected behavior remains conditional on:

- D-01 before final scoring configuration and completeness;
- D-02 before totals, precision, rounding, or effective totals;
- D-03 before strict/free team-selection enforcement;
- D-07/D-08 before production session and failed-login policy activation;
- D-10 before production recovery behavior;
- D-11 before offline draft behavior.

D-04 and D-05 are fixed baseline constraints and require no stakeholder resolution for the contrary behavior.

No tests are claimed to have passed because this remediation changed documentation only.
