# Domain Decision Mapping

## Purpose

This document maps requirements and open decisions to domain concepts. It does
not resolve open product decisions.

## Requirement Mapping

| RTM ID   | Stable requirement                        | Domain concept                                | Model treatment                                         |
| -------- | ----------------------------------------- | --------------------------------------------- | ------------------------------------------------------- |
| AUTH-01  | Dedicated judge accounts                  | User, JudgeAssignment                         | Model stable; credentials remain infrastructure concern |
| AUTH-02  | One active session per judge              | Session                                       | Model stable; timeout values unresolved D-07            |
| AUTH-03  | Server-validates session                  | Session, authorization policy                 | Model revocable status and policy dependency            |
| AUTH-04  | Logout and expiration invalidate sessions | Session                                       | Model transitions and server invalidation               |
| AUTH-05  | Failed login policy                       | Sign-in event, account protection             | Log event; thresholds unresolved D-08                   |
| AUTHZ-01 | Server-side role permissions              | Role, authorization policy                    | Model capability outcomes; no UI-only authorization     |
| AUTHZ-02 | Judge cannot view another judge           | ScoringForm, read-model policy                | Ownership filters are mandatory                         |
| AUTHZ-03 | Judge cannot view totals                  | EffectiveResult, response projection          | Hide totals at API/result projection boundary           |
| AUTHZ-04 | Secretary is read-only                    | Role, application commands                    | No score mutation command for Secretary                 |
| AUTHZ-05 | Only Administrator corrects               | ScoreCorrection                               | Enforce role in application service                     |
| COMP-01  | Administrator manages competitions        | Competition                                   | Stable command and repository boundary                  |
| TEAM-01  | Team required fields                      | Team                                          | Stable attributes                                       |
| TEAM-02  | Team order is official                    | Team.performanceOrder                         | Stable value; D-03 controls enforcement                 |
| TEAM-03  | Team order changes audited                | Team, AuditEvent                              | Stable audit requirement                                |
| SCORE-01 | 24-criteria form                          | ScoringConfiguration, Section, Criterion      | Configurable structure; D-01 mapping unresolved         |
| SCORE-02 | Approved scale                            | Criterion permitted values                    | Stable scale `0, 0.2, 0.4, 0.6, 0.8, 1`                 |
| SCORE-03 | All required values for final             | ScoringForm                                   | Stable completion invariant                             |
| SCORE-04 | Draft and Completed distinct              | ScoringForm lifecycle                         | Stable state machine                                    |
| SCORE-05 | Judge updates own draft                   | ScoringForm draft operation                   | Stable ownership and state rules                        |
| SCORE-06 | Completed form immutable to judge         | ScoringForm, FinalSubmission                  | Stable lock invariant                                   |
| SCORE-07 | Idempotent final submission               | FinalSubmission                               | Stable uniqueness and retry behavior                    |
| SCORE-08 | Stale updates rejected                    | ScoringForm revision                          | Stable concurrency requirement                          |
| SCORE-09 | Approved total formula                    | Scoring calculation policy                    | Configurable policy; D-02 unresolved                    |
| CORR-01  | Mandatory correction reason               | ScoreCorrection                               | Stable invariant                                        |
| CORR-02  | Correction metadata                       | ScoreCorrection                               | Stable immutable record                                 |
| CORR-03  | Original remains traceable                | FinalSubmission, ScoreCorrection              | Stable history invariant                                |
| CORR-04  | Effective result propagates               | EffectiveResult read model                    | Stable projection behavior                              |
| SEC-01   | Sensitive events audited                  | AuditEvent                                    | Stable event model                                      |
| SEC-02   | Audit logs protected                      | AuditEvent append-only policy                 | Stable integrity requirement                            |
| SEC-03   | Administrator reviews audit               | AuditEvent read service                       | Baseline access stable                                  |
| SYNC-01  | Central database authoritative            | Server services/repositories                  | Stable architecture requirement                         |
| SYNC-02  | Pending local data distinct               | Client sync state plus server acknowledgement | Domain model never infers local data as server saved    |
| SYNC-03  | Final requires server response            | FinalSubmission operation                     | Stable                                                  |
| SYNC-04  | Retry is idempotent                       | Idempotency key/reference                     | Stable                                                  |
| SEC-04   | Backup and recovery                       | Operations policy outside domain              | D-10 unresolved                                         |
| EXP-01   | Three XLSX sheets                         | Export read models                            | Stable minimum output shape                             |
| EXP-02   | Official team order                       | Team order and export sorting                 | Stable; D-03 affects workflow only                      |
| EXP-03   | Effective corrected result                | EffectiveResult                               | Stable                                                  |
| UX-01    | Persian RTL                               | Presentation contract                         | Domain-neutral UI concern                               |
| UX-02    | Save/submission states                    | Draft and final status                        | Stable status distinctions                              |
| UX-03    | Session replacement feedback              | Session status contract                       | D-07 affects timing                                     |

## P0 Gap Resolution Mapping

| P0 finding                  | Classification                                                | Resolution                                                                     |
| --------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| P0-01 Immutable snapshots   | Approved requirement with technical mechanism                 | Final submissions own immutable configuration-versioned criterion snapshots    |
| P0-02 Correction sequencing | Approved requirement with technical mechanism                 | Corrections use server sequence and effective-before/effective-after values    |
| P0-03 Database uniqueness   | Technical recommendation for approved uniqueness requirements | Form, final submission, active session, and correction uniqueness are explicit |
| P0-04 Draft revisions       | Approved requirement with technical mechanism                 | Server-acknowledged form-level revisions detect stale draft updates            |
| P0-05 Export consistency    | Approved requirement with technical mechanism                 | Exports use one consistent effective-result/configuration state                |

## Stable Requirements

These requirements can be represented in the domain now:

1. dedicated, role-bearing User accounts;
2. three baseline roles;
3. server-side authorization;
4. one-active-session concept;
5. competition and team ownership;
6. official team order as a stored value;
7. configurable four-section/twenty-four-criterion structure;
8. allowed score scale;
9. one permitted value per required criterion;
10. separate draft, processing, and completed states;
11. server-acknowledged save and final submission;
12. final form locking for judges;
13. stable unique form and idempotent final submission;
14. optimistic/revision concurrency;
15. Administrator-only correction in the baseline;
16. immutable original submission and correction history;
17. effective-result projections;
18. protected audit events;
19. central server-authoritative state;
20. XLSX export scopes and effective corrected values.

## Configurable or Extensible Structures

### Scoring Configuration

Needed for D-01 and D-02:

- section identifiers and display order;
- criterion identifiers and display order;
- section/criterion mapping;
- approved permitted values;
- calculation policy reference;
- precision and rounding policy;
- configuration version;
- activation/approval status.

The domain must not hard-code a total formula or create a 24-criterion list
before approval.

### Permission Policy

Needed for D-04 and D-05:

- role capabilities;
- object ownership rules;
- correction authorization;
- audit visibility;
- active-session monitoring.

The baseline remains Administrator-only correction and no Secretary correction
history unless the stakeholder decision changes D-05.

### Operational Policy

Needed for D-07 through D-10:

- session idle and absolute lifetime;
- failed-login threshold and lockout duration;
- account recovery process;
- audit retention and archival;
- backup frequency;
- RTO and RPO;
- server-failure handling for pending submissions.

These values should be configuration outside aggregates and not become domain
constants.

### Synchronization Policy

Needed for D-11:

- whether and how drafts persist locally;
- protection against account/device switching;
- logout invalidation behavior;
- local draft lifetime;
- recovery and deletion behavior;
- network disconnection operational process.

The central server remains authoritative. D-11 does not change the final
submission requirement.

## Open Decisions

### D-01: Criterion Distribution

**Affected requirements:** `PRD_EN.md` section 6.1; `SCORE-01`.

**Domain effect:** ScoringConfiguration, ScoringSection, and ScoringCriterion
must support a versioned approved mapping. The exact names, section membership,
and 24-criterion list must remain absent until the Technical Judging Official
approves them.

**Required stakeholder:** Technical Judging Official.

### D-02: Scoring Formula and Precision

**Affected requirements:** `PRD_EN.md` sections 6.3, 7.3, 12.4;
`SCORE-09`.

**Domain effect:** use an unresolved calculation-policy reference. Do not
calculate or validate a total formula. Preserve an approved precision policy
for exports when the stakeholder provides it.

**Required stakeholder:** Competition authority/Technical Judging Official.

### D-03: Team Order Enforcement

**Affected requirements:** `PRD_EN.md` section 5.3.

**Domain effect:** Team has a stored official performance order. ScoringForm
may include an available-team policy reference. The domain must not impose
strict sequential completion or unrestricted selection before approval.

**Required stakeholder:** Competition authority/Product Owner.

### D-04: Correction Authorization

**Affected requirements:** `PRD_EN.md` section 9.1;
`Security_and_Anti-Collusion_Requirements_EN.md` section 8.1.

**Domain effect:** baseline permission is Administrator-only. No Judge or
Secretary correction operation should be modeled as approved. Any future
delegation would require a formal requirements change and policy revision.

**Required stakeholder:** Product Owner/Competition authority.

### D-05: Secretary Correction-History Access

**Affected requirements:** `PRD_EN.md` section 10.3;
`Security_and_Anti-Collusion_Requirements_EN.md` section 3.1.

**Domain effect:** Secretary read models include current effective values.
Correction history may be modeled as immutable records but should not be
exposed through Secretary APIs until approved.

**Required stakeholder:** Product Owner.

### D-06: Competition Retention and Archival

**Affected requirements:** `PRD_EN.md` open decisions;
`Security_and_Anti-Collusion_Requirements_EN.md` section 9.3.

**Domain effect:** retain lifecycle and policy references only. Do not
introduce automatic deletion or archival as a guaranteed baseline behavior.

**Required stakeholder:** Product Owner/Administrator.

### D-07: Session Timeouts

**Affected requirements:** `PRD_EN.md` section 14;
`Security_and_Anti-Collusion_Requirements_EN.md` sections 5.3 and 13.

**Domain effect:** Session stores creation and activity metadata and refers
to configurable idle/absolute lifetime policies.

**Required stakeholder:** Security/Technical Owner.

### D-08: Failed-Login Policy

**Affected requirements:** `Security_and_Anti-Collusion_Requirements_EN.md`
sections 4.3 and 13.

**Domain effect:** audit failed attempts and support configurable protective
controls, but do not invent thresholds or lockout durations.

**Required stakeholder:** Security/Technical Owner.

### D-09: Audit Retention

**Affected requirements:** `Security_and_Anti-Collusion_Requirements_EN.md`
sections 9.3 and 13.

**Domain effect:** AuditEvent remains append-only and independently
protected. Retention and archival are external operational policies.

**Required stakeholder:** Product Owner/Security Owner.

### D-10: Backup and Recovery

**Affected requirements:** `PRD_EN.md` sections 13 and 15;
`Security_and_Anti-Collusion_Requirements_EN.md` sections 10 and 12.

**Domain effect:** no backup policy belongs in domain entities. Define
reconciliation behavior for incomplete/pending submissions after a server
failure once RTO/RPO and recovery ownership are approved.

**Required stakeholder:** Technical/Operations Owner.

### D-11: Offline Draft Behavior

**Affected requirements:** `PRD_EN.md` sections 11.3 and 14;
`Security_and_Anti-Collusion_Requirements_EN.md` section 11.

**Domain effect:** client sync state is transient and separate from server
draft/final state. No local persistence mechanism should be added until
approved. Final submission remains connection and server-response dependent.

**Required stakeholder:** Product Owner/Security/Technical Owner.

## Potential Inconsistencies or Gaps

1. The PRD says the judge cannot view submitted criterion scores in the
   permission matrix, while section 4.4 says view own submitted scores is
   "No by default" and could be explicitly approved. The model should not
   expose them and should require a policy decision if access changes.
2. The security document says the Secretary correction history is "No by
   default," while D-05 states baseline history access is absent. This is
   consistent but should remain unchanged until approval.
3. The exact state names for competition lifecycle are not in the source
   requirements. They are not stable product requirements and should not be
   implemented from this design alone.
4. The source defines 24 criteria and four sections but omits criterion
   names and distribution. D-01 blocks a final scoring schema.
5. The formula is unresolved and must not be inferred from "total score."
6. Team-order enforcement is explicitly unresolved and cannot be encoded
   without stakeholder approval.
7. D-11 prohibits local persistence assumptions in this phase. The network
   requirements still permit pending UI state and server reconciliation.
8. Audit retention and backup policy are operational decisions, not domain
   facts.
9. The PRD expects a judge number, but the RTM and security document do not
   define whether judge number is stable, unique, or contest-specific.
   This should be resolved before final assignment and export design.
10. The PRD requires team number and judge number in exports but does not
    define uniqueness scope. The model should use internal immutable IDs and
    treat displayed numbers as separately approved values.
