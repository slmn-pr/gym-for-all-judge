# Phase 5.0 - Requirements Traceability

**Document status:** Architecture traceability  
**Scope:** PRD, security, RTM, domain, existing implementation, and open decisions  

## 1. Classification Legend

- **Existing**: capability reported by existing Phase 3/4 implementation or PostgreSQL verification.
- **Architectural proposal**: design required for the next workflow implementation.
- **Blocked**: requires an open stakeholder decision.
- **Unresolved**: remains a policy or operational question.

## 2. Core Traceability

| RTM/Requirement | Phase 5 design coverage | Classification | Blocker/condition |
|---|---|---|---|
| AUTH-01 Dedicated Judge accounts | existing `User`/JudgeAssignment; server actor attribution | Existing | production credential provisioning remains operational |
| AUTH-02 One active session per Judge | existing atomic replacement and partial unique index | Existing | D-07 timeout values |
| AUTH-03 Server session validation | existing SessionGuard and active-account checks | Existing | D-07/D-08 conditions |
| AUTH-04 Logout/expiration invalidation | existing state transitions and guarded requests | Existing | D-07 |
| AUTH-05 Failed sign-ins | audit/protection boundary proposed; process-local implementation exists | Existing with condition | D-08 |
| AUTHZ-01 Server role permissions | deny-by-default roles and centralized policy | Existing; hardened | all routes require explicit public/role metadata |
| AUTHZ-02 Judge cannot view another Judge | ownership and resource checks plus private read projections | Existing plus proposed | every new route must add resource checks |
| AUTHZ-03 Judge cannot view totals/aggregates | separate Judge projections omit totals and aggregates | Existing/proposed | D-02 formula blocks total implementation |
| AUTHZ-04 Secretary read-only | Secretary mutation/correction policies denied | Existing | preserve baseline |
| AUTHZ-05 Administrator-only correction | centralized role policy and correction guard | Existing; creation workflow proposed | D-04 remains approved baseline |
| COMP-01 Administrator manages competition | Competition aggregate and Administrator operations | Architectural proposal | D-06 lifecycle/retention |
| TEAM-01 Team required fields | existing Team model and fields | Existing | display-number scope unresolved |
| TEAM-02 Official team order | persisted performanceOrder and export sort design | Existing/proposed | D-03 |
| TEAM-03 Team-order audit | order change command and audit event | Architectural proposal | Administrator authorization |
| SCORE-01 Four sections/24 criteria | versioned configuration structure exists | Existing structure; proposal blocked | D-01 |
| SCORE-02 Approved scale | existing database and domain scale requirement | Existing | exact scale remains 0/0.2/0.4/0.6/0.8/1 |
| SCORE-03 All required scores | final validation in transaction | Architectural proposal | D-01 defines exact required set |
| SCORE-04 Draft distinct from Completed | existing form status/revision | Existing/proposed | no local state as server confirmation |
| SCORE-05 Own draft update | resource ownership/revision/state proposal | Existing/proposed | D-11 local draft policy |
| SCORE-06 Completed immutable to Judge | form lock and immutable submission | Existing/proposed | direct API/update endpoints must recheck |
| SCORE-07 Idempotent final submission | final key/uniqueness transaction | Existing persistence; workflow proposed | key contract/response reconciliation |
| SCORE-08 stale updates rejected | form revision and PostgreSQL concurrency protection | Existing/proposed | draft history policy not required |
| SCORE-09 approved total formula | calculation boundary only | Blocked | D-02 |
| CORR-01 mandatory correction reason | existing reason guard and persistence reason check | Existing/proposed | correction endpoint transaction required |
| CORR-02 correction metadata | existing append-only model | Existing/proposed | effective sequence scope must be explicit |
| CORR-03 original traceable | immutable submission/snapshot | Existing | preserve |
| CORR-04 effective propagation | effective projection plus Secretary/export design | Existing projection/proposal | D-02 totals |
| SEC-01 sensitive audit events | existing AuditEvent and trusted audit boundary | Existing/proposed | D-09 retention |
| SEC-02 audit logs protected | PostgreSQL runtime protections and append-only policy | Existing | operational access/review controls |
| SEC-03 Administrator audit review | role policy and audit review service boundary | Existing/proposed | no live route claimed |
| SYNC-01 central database authority | server/repository architecture | Existing/proposed | D-10 recovery |
| SYNC-02 local pending distinct | server acknowledgement response contract | Architectural proposal | D-11 |
| SYNC-03 server-confirmed final | explicit success/reconciliation requirement | Architectural proposal | no UI implementation claimed |
| SYNC-04 retry reconciliation | idempotency plus server-state query | Architectural proposal | test implementation remains future |
| SEC-04 backup/recovery | operational boundary only | Blocked | D-10 |
| EXP-01 XLSX three sheets | export read/export service boundary | Architectural proposal | API/UI implementation absent |
| EXP-02 official team order | performanceOrder sort and export design | Existing/proposed | D-03 affects workflow, not stored order |
| EXP-03 effective corrected export | effective read model | Architectural proposal | D-02; D-09 policy; D-05 baseline remains denial |
| UX-01 Persian RTL | presentation only | Not in Phase 5 scope | UI implementation future |
| UX-02 saved/pending/failed/completed feedback | response/status contract | Architectural proposal | D-11 UX behavior |
| UX-03 session replacement feedback | auth contract | Existing/proposed | D-07 |

## 3. PRD Section Traceability

| PRD area | Architecture coverage |
|---|---|
| 4. Roles and permissions | centralized role policy, server principal, resource scopes |
| 5. Competition/team data | Competition and Team aggregate responsibilities |
| 5.3 official team order | persisted order, D-03 neutral selection policy |
| 6. Scoring form | versioned configuration, scale, completeness; D-01/D-02 blocked |
| 7. lifecycle and concurrency | Not Started/In Progress/Completed, revision, idempotency |
| 8. Judge workflow | owner-scoped form workflow and Judge isolation |
| 9. corrections | Administrator-only append-only correction and effective projection |
| 10. Secretary panel | submitted/effective/status read model; no mutation/history |
| 11. communication/sync | server authority, acknowledgement, reconciliation |
| 12. XLSX export | export boundary and required effective/order consistency |
| 13. data integrity | transactions, uniqueness, PostgreSQL protection |
| 14. UX | response-state distinctions and secure error-state requirements |
| 15. acceptance | architecture acceptance surfaces are specified, not claimed passed |
| 16. open decisions | D-01 through D-11 register preserved |

## 4. Security Findings Traceability

| Phase 4.3/4.3.1 finding | Phase 5 disposition |
|---|---|
| F-01 protected-route role metadata omission | resolved by explicit public/role metadata and deny-by-default guard; every new route must retain it |
| D-07 timeout policy | preserved unresolved; no default or invented timeout |
| D-08 failed-login protection | preserved unresolved; no distributed threshold or lockout invented |
| production credential provisioning | not implemented or resolved; workflow must consume external/approved credential boundary |
| missing live HTTP E2E coverage | not claimed; future implementation requires live route verification |
| correction HTTP workflow absent | retained as future transactional design |
| Judge cross-competition isolation | preserved in form and resource checks |
| Secretary correction/history denial | preserved in role and API design |
| PostgreSQL protected-record mutation denial | preserved as mandatory requirement |
| correction/audit append-only | preserved as transaction/audit requirement |

## 5. Open Decision Impact Matrix

| Decision | D-01 | D-02 | D-03 | D-07 | D-08 |
|---|---|---|---|---|---|
| Competition setup | - | - | team order display | - | - |
| Team management | - | - | selection policy | - | - |
| Judge assignment | - | - | available team policy | session dependency | account recovery dependency |
| Scoring configuration | required exact mapping | formula policy | - | - | - |
| Draft lifecycle | required criterion set | - | open form policy | - | - |
| Final submission | required completeness set | total policy | form sequence only if approved | - | - |
| Correction | criterion scope | total/effective precision | - | - | - |
| Effective result | criterion names | total formula | - | - | - |
| Secretary panel | criterion/detail fields | total display | team display policy | - | - |
| Export | criterion detail fields | precision/rounding | team order enforcement/workflow | - | - |
| Session/auth | - | - | - | timeout values | threshold/lockout |

## 5.1 Approved Baseline Constraints

D-04 and D-05 are established requirements and are excluded from the open-decision register:

- D-04: only Administrators may correct submitted scores.
- D-05: Competition Secretaries cannot access correction history.

Any future exception or delegation requires a formal requirements change. These constraints do not depend on stakeholder open decisions.

Additional open decisions:

- D-06 blocks competition retention/archival;
- D-09 blocks audit retention/archival;
- D-10 blocks backup/recovery and pending-submission recovery;
- D-11 blocks an approved local draft/account-switching policy.

## 6. Requirement Risk Review

| Risk | Severity | Status | Required mitigation |
|---|---|---|---|
| D-01/D-02 guessed implementation | High | Blocked | do not finalize criteria or calculations |
| D-03 strict/free policy invented | High | Blocked | keep team availability policy unresolved |
| correction race/lost effective value | High | Architecture proposal | serialize sequence and effective state in one transaction |
| final response-loss ambiguity | High | Architecture proposal | idempotency and reconciliation |
| Judge confidentiality bypass | High | Existing/protected by proposal | server principal, ownership, and projection on every route |
| role guard metadata omission | Medium/High | Hardened | deny-by-default metadata test |
| Secretary correction bypass | High | Existing policy/proposal | deny mutation/history capabilities |
| direct protected-table mutation | High | Existing PostgreSQL protection | retain runtime/migration role separation |
| export inconsistent correction/configuration state | High | Architecture proposal | one consistent read/export transaction |
| D-07 undefined timeout | Medium | Blocked | configure stakeholder values before production |
| D-08 undefined lockout | Medium | Blocked | configure approved distributed protection |
| D-11 local draft mistaken for confirmed state | High | Blocked | separate pending UI state and server acknowledgement |
| display-number uniqueness collision | Medium | Unresolved | internal IDs and policy decision |
| historical export reproducibility | Medium | Unresolved | no artifact retention or replay claim |

## 7. Identified Contradictions or Gaps

- The PRD says Judge own submitted criterion visibility is denied in the permission matrix, while the matrix description allows "No by default." The baseline architecture remains conservative and does not expose own submitted criterion scores.
- D-04/D-05 remain approved baseline constraints and must not be generalized or moved into the open-decision register.
- The approved source does not define a competition lifecycle. No Planning/Active/Closed/Archived/Cancelled lifecycle is added.
- D-01 and D-02 directly block a final schema, UI, calculation, and total export.
- D-03 can change team-selection operations but does not alter official team-order storage.
- D-11 does not alter the baseline that final submission requires server acceptance.
- Phase 4 reports verify unit/guard and PostgreSQL protections, but not live deployed HTTP or scoring workflows.
- Export historical reproducibility is not approved; exports may use current effective values.

## 8. Approval Status

### Approved for architecture

- package and aggregate boundaries;
- existing authentication/session foundation;
- existing role and resource authorization;
- existing PostgreSQL integrity protections;
- draft revision and form lifecycle;
- immutable submission snapshots;
- append-only correction/effective/audit model;
- effective-result and export read boundaries.

### Approved with conditions

- workflow implementation may proceed only after all decisions affecting the specific workflow are approved;
- D-01/D-02/D-03 must be approved before final scoring/team workflow implementation;
- D-07/D-08 must be approved before production authentication policy activation;
- D-09/D-10/D-11 require operational policy approval;
- D-04 and D-05 remain fixed baseline constraints unless changed through formal requirements.

### Rejected

- invented criterion names or distribution;
- invented total formula or rounding;
- invented team strictness/free-selection policy;
- invented competition lifecycle;
- Judge or Secretary corrections;
- Judge total/other-Judge visibility;
- local draft state represented as server completion;
- silent overwrite or deletion of original submissions/corrections/audit records.

## 9. Final Recommendation

Proceed to a narrowly bounded implementation phase only after stakeholder resolution of D-01, D-02, and D-03. In that implementation phase, implement the competition/team foundation and transactional scoring boundaries in the following order:

1. preserve existing authentication, role, and PostgreSQL protections;
2. implement competition/team/assignment/official-order operations;
3. implement the approved versioned scoring configuration;
4. implement own-draft and final-submission transactions;
5. implement effective-result and Administrator correction transactions;
6. implement Secretary status/result reads and exports;
7. execute live route, race, reconciliation, and PostgreSQL verification.

This document does not claim implementation or test verification. It records architecture approval and the conditions under which a future implementation may proceed.
