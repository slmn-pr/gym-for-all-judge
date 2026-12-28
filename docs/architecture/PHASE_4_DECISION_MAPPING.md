# Phase 4 Decision Mapping

## 1. Purpose

This document maps Phase 4 authentication and authorization decisions to requirements, existing persistence, unresolved decisions, and implementation prerequisites.

It is an architecture report only. It resolves no business policy.

## 2. Stable Architecture Decisions

| Topic | Phase 4 decision |
|---|---|
| Identity authority | Server-side Session plus associated User record |
| Role authority | Server-stored `Role`; client role values are never trusted |
| Judge authority | Authenticated User ID plus active JudgeAssignment |
| Protected APIs | Authentication, account, role, and resource/state guards |
| Judge isolation | Own-form ownership checks and explicit own-form read projections |
| Secretary access | Submitted/effective results and status; no mutation or correction history |
| Administrator access | Setup, account, session, audit, export, and correction operations |
| Correction authority | Administrator-only server guard |
| Session storage | Server Session record, raw credential only in transport, database token hash |
| Session replacement | Atomic User-row serialization and partial unique active-session invariant |
| Invalid session | Reject protected operations with generic `401` |
| Audit | Trusted append-only server audit events for security-sensitive operations |
| Persistence schema | No Phase 4 schema change |

## 3. Requirements Traceability

| Requirement | Architecture mapping | Verification focus |
|---|---|---|
| AUTH-01 | Dedicated account identity, server credential verification, JudgeAssignment | Individual Judge login and attributed operations |
| AUTH-02 | Atomic replacement and one-active-session index | Concurrent Judge sign-in leaves one active session |
| AUTH-03 | Server principal/session guard on every protected request | Revoked credential is rejected immediately |
| AUTH-04 | Logout and expiration transition to server invalid states | Old credentials cannot execute operations |
| AUTH-05 | Configurable failed-login protection and audit event | Failed attempts are logged and policy hooks exist |
| AUTHZ-01 | Role guard plus server resource guard | Direct API unauthorized requests return deny |
| AUTHZ-02 | Judge ownership and read projection | Judge cannot obtain another Judge ID's data |
| AUTHZ-03 | Judge projections omit totals/aggregates | No judge total in own judging payload |
| AUTHZ-04 | Secretary mutation operations denied | Direct Secretary mutation requests fail |
| AUTHZ-05 | Administrator-only correction guard | Judge/Secretary correction requests fail |
| SCORE-05 | Own-draft, In Progress, revision checks | Only owner can update acknowledged draft |
| SCORE-06 | Completed form mutation denial | Direct API update rejected |
| SCORE-07 | Existing idempotency reconciliation plus authenticated context | Retry returns one result |
| CORR-01/02/03 | Existing correction aggregate, reason, actor, history | Corrected value is auditable and original preserved |
| CORR-04 | Secretary effective-result read model | Secretary/export use current effective value |
| SEC-01/02/03 | Trusted append-only AuditEvent and Administrator review | Security events protected and visible to Administrator |
| UX-03 | Session replacement/expiry generic outcome contract | User receives clear safe recovery path |
| EXP-01/02/03 | Role export guard and consistent effective-result projection | Three sheets, official order, effective values |

## 4. Unresolved Decisions

### D-07: Session Idle and Absolute Timeout

**Status:** unresolved.

**Required by:** Security/Technical Owner.

**Architecture dependency:**

- Session stores `createdAt` and `lastActivityAt`;
- every protected request evaluates configured idle and absolute lifetime;
- timeout processing changes Session status to `EXPIRED`;
- timeout configuration is external, validated, and documented;
- UI receives a generic expiry outcome.

**Not selected:** duration values.

### D-08: Failed-Login Threshold and Lockout

**Status:** unresolved.

**Required by:** Security/Technical Owner.

**Architecture dependency:**

- failed attempts are audited;
- sign-in endpoint applies an external protective policy;
- threshold, duration, scope, and recovery are configuration inputs;
- generic error response prevents account enumeration;
- lockout or equivalent control does not expose credential details.

**Not selected:** attempt threshold, lockout duration, or recovery mechanism.

### D-04: Administrator-Only Correction

**Status:** baseline approved; formal exception would require D-04 approval.

**Architecture mapping:** correction endpoint requires the server-stored `ADMINISTRATOR` role and mandatory reason.

### D-05: Secretary Correction-History Access

**Status:** no Secretary history access in the baseline.

**Architecture mapping:** Secretary sees effective results, not correction history.

## 5. Existing Persistence and Boundary Mapping

| Existing artifact | Authentication/authorization use |
|---|---|
| `User.role` | Server-stored role authority |
| `User.accountStatus` | Immediate account enable/disable check |
| `User.judgeNumber` | Display/assignment data, never a substitute for User ID |
| `JudgeAssignment` | Competition assignment and active Judge scope |
| `Session.tokenHash` | Revocable server session credential reference |
| `Session.status` | Active/replacement/logout/revoke/expiry state |
| `Session` partial unique index | One active session per user invariant |
| `ScoringForm` | Ownership, lifecycle, revision, and completion guard |
| `FinalSubmission` | Immutable submitted result and idempotency boundary |
| `ScoreCorrection` | Administrator correction history |
| `EffectiveCriterionValue` | Role-specific current effective read model |
| `AuditEvent` | Append-only security and business evidence |
| Runtime/migration database roles | Runtime identity may not bypass triggers or manage migrations |

No authentication or role field may be accepted by the database from a client.

## 6. Architecture Contradictions and Gaps

### Identified Contradictions

1. The PRD permission matrix says own submitted criterion access is "No by default," which is not a positive requirement for implementation. This architecture denies it until a formal policy approves it.
2. The PRD Secretary audit-log access is "No by default," and D-05 similarly leaves correction history unresolved. This architecture denies Secretary audit/correction-history access.
3. The PRD references a Judge's own total after judging and aggregate visibility, but D-02 is unresolved. The architecture does not invent a formula or exposure rule; it denies Judge aggregate/own-total visibility while judging.
4. D-11 is unresolved for offline drafts. Architecture preserves server-authoritative draft state and does not authorize local pending data to infer server completion.

### Missing Requirements

1. The login identifier is not approved: account ID, separate username, or another identifier.
2. Credential-hash storage is not represented in the current schema.
3. Password reset and account recovery are not specified.
4. Session idle and absolute timeout values are absent.
5. Failed-login threshold, lockout duration, and recovery policy are absent.
6. Browser cookie CSRF mode and transport binding are not specified.
7. Judge-number uniqueness scope is unresolved.
8. Secretary competition scope is not separately modeled.
9. Audit retention and archival remain D-09.
10. Account/role changes and immediate session invalidation behavior should be covered by explicit API acceptance tests.

## 7. Implementation Risks

| Risk | Mitigation |
|---|---|
| Credentials stored or logged as plaintext | Verification adapter, secret filtering, and credential-free audit contract |
| Client supplies role/Judge identity | Ignore client identity fields; derive from Session and assignment |
| Replaced session remains usable | Server session lookup plus partial unique index and atomic replacement |
| Judge reads another Judge data | Explicit ownership predicate and own-form projections |
| Secretary mutates scores | No Secretary mutation route; role guard on every command |
| Administrator correction bypass | Server role check plus mandatory reason and transaction/correction invariants |
| Session/role change races | Account and session checks before operation; transaction/recheck where state is critical |
| Audit events expose secrets | Strict audit payload allowlist and no raw credential fields |
| Repeated sign-in creates duplicates | User lock and database active-session invariant |
| Deactivated account remains active | Account-status check on every request plus session revocation |
| Totals leak to Judge | API projection deny totals and aggregates until approved formula/access policy |
| UI-only enforcement | No protected resource or action without server guard |
| Migration credential used by runtime | Runtime/migration role separation remains mandatory |

## 8. Completion and Review Result

**Architecture review result: Approved for specification, not implementation.**

The Phase 4 architecture is consistent with the approved PRD, Security Requirements, RTM, domain boundaries, and Phase 3 persistence model in its stable decisions.

The design leaves D-07 and D-08 unresolved and explicitly configurable. D-04 remains Administrator-only. D-05 remains Secretary-history-denied. D-01, D-02, and D-11 do not introduce authentication exceptions or extra business behavior.

Before implementation, stakeholders must approve:

- credential storage and login identifier design;
- D-07;
- D-08;
- account recovery;
- transport and CSRF policy;
- Secretary competition scope;
- Judge-number uniqueness if used for identity or assignment.

No persistence schema, application code, UI, or business workflow changes are included in this Phase 4 deliverable.
