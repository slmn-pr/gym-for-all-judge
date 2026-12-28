# Authorization Matrix

## 1. Purpose

This matrix defines server-enforced permissions for Judge, Competition Secretary, and Administrator. It is the authorization contract for every protected API operation.

A frontend hidden control is never a permission boundary. The API must repeat role and resource checks for direct requests.

## 2. Role Definitions

| Role | Scope |
|---|---|
| Judge | Own account, active JudgeAssignments, own team forms, own draft/status, and no another judge's score data |
| Competition Secretary | Competition-level submitted results and status, read-only export access, and no score mutation or account/security administration |
| Administrator | Competition/team setup, account and assignment management, session monitoring, audit review, exports, and correction authority |

## 3. Authorization Rules

Every protected operation uses this sequence:

1. Resolve and validate the server-side session.
2. Resolve the associated account and verify `ACTIVE` status.
3. Resolve the server-stored role.
4. Verify the role has the requested capability.
5. Verify assignment, competition, team, form, and record ownership.
6. Verify record lifecycle and revision/state constraints.
7. Execute atomically or deny.

Judge operations must use the authenticated user ID, never a Judge ID supplied in a request body or query.

Secretary and Administrator operations must be scoped by server-authorized competition access. The baseline has no competition-specific Secretary assignment model; a Secretary may use authorized competition read APIs within the current baseline unless a future approved scope restricts it.

## 4. Authorization Matrix

| Operation / Resource | Judge | Competition Secretary | Administrator |
|---|---|---|---|
| Sign in and sign out own account | Allowed | Allowed | Allowed |
| Change or select role, actor, or Judge identity in a request | Denied | Denied | Denied |
| View competition and team information | Allowed for authorized assigned competition and teams | Allowed for authorized competition/team read models | Allowed |
| Create or edit competition | Denied | Denied | Allowed |
| Create, edit, activate, or deactivate teams | Denied | Denied | Allowed |
| Update official team performance order | Denied | Denied | Allowed, audited |
| View own judge form status | Allowed only for own assignment/forms | Denied as a Judge-own API; may use Secretary status read model | Allowed |
| Open own In Progress/Not Started form | Allowed only for own assignment, competition, team, and active account | Denied | Allowed only as read or administrative status where the API provides it; not as a Judge mutation |
| Create own draft | Allowed only for own form, active session, In Progress/Not Started transition, and valid assignment | Denied | Denied unless an approved administrator workflow exists |
| Update own draft | Allowed only with expected server revision and In Progress state | Denied | Denied |
| Read draft or own criterion values | Allowed only as an acknowledged draft needed to continue judging | No own-Judge draft scope; must use submitted read models only | Allowed for operational monitoring only, not a Judge identity impersonation |
| Finalize own form | Allowed only for own form, complete approved values, active session, In Progress state, and idempotency context | Denied | Denied |
| Modify Completed form | Denied | Denied | Denied as a judge mutation; only a separate approved Administrator correction operation may change the effective value |
| View another Judge's draft | Denied | Denied | Denied unless an explicit operational read is formally approved; never as a Judge API |
| View another Judge's submission | Denied | Allowed for submitted criterion scores and totals | Allowed |
| View own submitted criterion scores | Denied by the baseline; D-05-style approval is required before exposing them | Allowed | Allowed |
| View another Judge's totals | Denied | Allowed | Allowed |
| View aggregate/final competition results while judging | Denied | Allowed for submitted/effective results | Allowed |
| View own total after submission during judging | Denied | Not applicable | Administrator may view through result read model |
| View incomplete and in-progress judging status | Denied for aggregate data; own form status only | Allowed | Allowed |
| View all eight judges' status | Denied | Allowed | Allowed |
| Create/edit/deactivate Judge account | Denied | Denied | Allowed, audited |
| Create/edit JudgeAssignment | Denied | Denied | Allowed, audited |
| Deactivate own or another Judge account | Denied | Denied | Allowed only for Administrator |
| View active Judge sessions | Denied | Denied by default | Allowed |
| Replace/refresh session | Allowed only for own successful login/renewal according to policy | Allowed for own account | Allowed for own account |
| Administrative revoke of a session | Denied | Denied | Allowed for session administration |
| View sign-in/session replacement activity | Denied | Denied by default | Allowed |
| Correct submitted score | Denied | Denied | Allowed only with valid target, approved score, mandatory reason, and active Administrator account |
| View correction history | Denied | Denied by baseline D-05 | Allowed |
| View current effective corrected result | Not allowed for aggregate/total visibility while judging | Allowed | Allowed |
| View audit logs | Denied | Denied by default | Allowed |
| Append audit event | Denied as a direct user capability; only trusted server services may append | Denied as direct access | Server service only; Administrator cannot silently rewrite/delete through normal APIs |
| Edit/delete audit event | Denied | Denied | Denied |
| Export competition results | Denied | Allowed for the approved XLSX scopes | Allowed |
| Export another Judge's score data | Denied | Allowed only through Secretary export scope | Allowed |
| Export correction history | Denied | Denied unless D-05 is formally approved | Allowed |
| Read server reconciliation state after retry | Allowed only for own form/final submission | Not applicable | Allowed for administrative read scope |
| Reconcile repeated final submission | Allowed only for own form and matching idempotency key | Denied | Denied as Judge operation |

## 5. Resource Ownership Validation

Judge operations require all of the following:

- session belongs to the authenticated user;
- user role is `JUDGE`;
- user account is `ACTIVE`;
- JudgeAssignment exists for the authenticated Judge and competition;
- assignment status is `ACTIVE`;
- ScoringForm assignment is the same assignment;
- ScoringForm competition and team match the requested IDs;
- submitted form is not being mutated after completion;
- revision and idempotency constraints pass.

For draft operations, the API must not accept a Judge ID as an authority. Missing ownership is rejected before returning form data.

For submission operations, the form, competition, team, JudgeAssignment, and active session must match. Structural persistence validation is necessary but not sufficient; application authorization must run before the transaction.

For read operations, Judge responses must use explicit own-form projections. The projection must omit:

- another judge's draft or submission;
- aggregate totals;
- a Judge's own total while the baseline judging restriction applies;
- session tokens;
- correction-history detail when not approved.

## 6. API Authorization Guards

A protected API operation must contain or compose four distinct guards:

| Guard | Purpose | Failure |
|---|---|---|
| Authentication | Resolve valid server-side principal | 401 |
| Account | Verify active account | 401 |
| Role | Verify capability | 403 |
| Resource and state | Verify ownership, assignment, lifecycle, and revision | 403 or 409/422 by stable operation outcome |

The resource guard must run after authentication and role checks. Validation must not reveal whether a target record exists when the caller is not authorized.

Use consistent outcomes:

- `401` for invalid session or account;
- `403` for authenticated but unauthorized role/object access;
- `409` or a stable conflict outcome for stale revision, competing idempotency key, or conflicting lifecycle state;
- `422` or a stable validation outcome for invalid score or incomplete submission;
- `404` only when disclosure-safe and not distinguishable from unauthorized resources.

## 7. Anti-Collusion Boundaries

- Judge-to-Judge access is prohibited regardless of direct API request shape.
- Secretary cannot mutate a score or correction.
- Administrator-only correction is enforced on the server and not inferred from UI role.
- Administrator visibility of submitted data does not grant score replacement through ordinary update APIs.
- Audit and correction history use append-only application services.
- Real-time updates must use role-specific projections and must not broadcast another Judge's private data to Judge clients.

## 8. Requirement and Decision Traceability

| Requirement | Architecture treatment |
|---|---|
| AUTHZ-01 | Role guards on every protected API operation |
| AUTHZ-02 | Judge ownership and record-scope filtering |
| AUTHZ-03 | Judge response projections omit totals and aggregates |
| AUTHZ-04 | Secretary mutation endpoints are absent; mutation operations are denied |
| AUTHZ-05 | Administrator-only correction guard |
| SCORE-05 | Own-draft ownership and In Progress validation |
| SCORE-06 | Completed-form mutation denial |
| CORR-01/CORR-02 | Mandatory reason and immutable correction metadata |
| SEC-01/SEC-02 | Trusted append-only audit service and protected review |
| EXP-02/EXP-03 | Export role and effective-result projections |
| D-04 | Baseline remains Administrator-only correction |
| D-05 | Secretary correction history remains denied |
