# Phase 4.2 Authorization and Role-Based Access Control Implementation Report

## 1. Executive Assessment

Phase 4.2 adds centralized, deny-by-default application authorization to the Phase 4.1 server session implementation. The implementation adds role guards, a capability policy, and resource/service boundary checks for Judge ownership, competition scope, Secretary read-only access, and Administrator-only correction.

PostgreSQL integration execution is not available in the current environment because `DATABASE_URL` and `MIGRATION_DATABASE_URL` are unset. Unit authorization tests and all build/lint/typecheck checks passed. Approval is therefore **not recommended until the PostgreSQL integration suite is run against the configured runtime/migration roles**.

## 2. Architecture Implemented

- Authentication remains server-authoritative through `SessionGuard`; protected authorization handlers receive only the server-derived `AuthPrincipal`.
- `AuthorizationPolicy` centrally maps capabilities to `JUDGE`, `COMPETITION_SECRETARY`, and `ADMINISTRATOR`.
- `RolesGuard` enforces route-level role metadata with `401` for missing principal context and `403` for authenticated role denial.
- `@Roles(...)` is the decorator for role metadata.
- `ResourceAuthorizationService` enforces resource and lifecycle checks at the service/API boundary.
- Judge form access requires an active assignment matching the authenticated user, competition, team, and form.
- Judge draft mutation requires In Progress/Not Started eligibility, matching revision, active assignment, and ownership.
- Secretary access is limited to submitted/effective result and status capabilities. It has no correction-history or correction capability.
- Administrator-only correction requires the server role and a nonblank reason.
- Correction and audit records remain handled by the existing append-only persistence services.
- Unauthorized or nonexistent private resources use the same generic forbidden outcome.

## 3. Exact Files Changed

### Authorization implementation

- `apps/api/src/authorization/authorization-policy.ts`
- `apps/api/src/authorization/roles.decorator.ts`
- `apps/api/src/authorization/role.guard.ts`
- `apps/api/src/authorization/resource-authorization.service.ts`
- `apps/api/src/authorization/authorization.module.ts`
- `apps/api/src/authorization/authorization.controller.ts`
- `apps/api/src/app.module.ts`
- `apps/api/src/auth/auth.module.ts`

### Tests

- `apps/api/src/authorization/authorization.test.ts`
- `packages/database/src/PersistenceRemediation.integration.test.ts`

## 4. Role and Permission Coverage

| Capability | Judge | Secretary | Administrator |
|---|---|---|---|
| Competition/team read | Assigned competition only | Competition read baseline | Allowed |
| Own form/draft read | Own active assignment/form | Denied | Operational read allowed |
| Draft update/finalize | Own form, active assignment, revision/lifecycle | Denied | Denied |
| Completed form modification | Denied | Denied | Denied as Judge mutation |
| Submitted criterion result read | Denied | Allowed through submitted/effective read model | Allowed |
| Aggregate/own totals while judging | Denied | Allowed only for submitted/effective result baseline | Allowed |
| Correction history | Denied | Denied | Allowed |
| Create correction | Denied | Denied | Allowed with reason |
| Account/assignment/session/audit administration | Denied | Denied | Allowed |

## 5. Resource Ownership Enforcement

- Judge ownership is derived from `principal.userId`, never a body/query Judge ID.
- Form, team, competition, assignment, and assignment status must match.
- Draft mutation checks form status and revision before repository mutation.
- Submission/effective/correction reads verify submission, form, and competition scope.
- Cross-competition requests and unknown private IDs return a generic `403`.
- Role checks precede resource checks where route metadata is used.
- SessionGuard continues to enforce active session and active account status before authorization.

## 6. Tests Added

API unit tests cover:

- Judge/Secretary/Administrator role policy;
- role guard ignoring client-supplied role fields;
- Judge-to-Judge form isolation;
- cross-competition form access;
- Secretary correction-history denial;
- Secretary correction denial;
- mandatory Administrator correction reason;
- completed form mutation denial.

PostgreSQL integration coverage was extended with a cross-competition assignment/form isolation fixture. Existing integration coverage also includes:

- session replacement and revoked session behavior;
- deactivated account access;
- draft revision concurrency;
- immutable submission protection;
- correction immutability and mandatory reason;
- correction/effective-result concurrency;
- runtime/migration database role separation.

## 7. Verification Results

### Passed

- `pnpm --filter @repo/api test -- --runInBand`: 5 suites passed, 17 tests passed.
- `pnpm --filter @repo/api typecheck`: passed.
- `pnpm typecheck`: 10 tasks passed.
- `pnpm --filter @repo/api lint`: passed.
- `pnpm --filter @repo/database lint`: passed.
- `pnpm lint`: 6 tasks passed.
- `pnpm --filter @repo/api build`: passed.
- `pnpm --filter @repo/database build`: passed.
- `pnpm build`: 6 tasks passed.

### PostgreSQL unavailable

- `pnpm --filter @repo/database test`: failed before database assertions because `DATABASE_URL` is unset. The suite reported 3 structural tests passed and 16 integration tests failed at environment prerequisites.
- `pnpm test`: workspace test run failed only at the database package's missing `DATABASE_URL`; API test output remained independent and passed in the direct API run.

The PostgreSQL suite requires:

- `DATABASE_URL` using `gym_app_runtime`;
- `MIGRATION_DATABASE_URL` using the migration role;
- the existing migrations and database role protections deployed.

## 8. Requirements Traceability

| Requirement | Implementation |
|---|---|
| AUTHZ-01 | Server role guard and centralized capability policy |
| AUTHZ-02 | Judge form and assignment ownership checks |
| AUTHZ-03 | Judge route projections omit totals/aggregates and submitted own totals |
| AUTHZ-04 | Secretary has no mutation/correction capabilities |
| AUTHZ-05 | Administrator-only correction policy and reason check |
| SCORE-05 | Active assignment and revision/In Progress draft checks |
| SCORE-06 | Completed form mutation denial |
| CORR-01/CORR-02 | Mandatory correction reason and existing append-only correction record |
| CORR-03 | Existing original submission and snapshot immutability preserved |
| CORR-04 | Secretary/Admin effective-result read uses current effective repository |
| D-05 | Secretary correction-history route/capability denied |
| SEC-01/SEC-02 | Existing trusted append-only audit and correction repositories preserved |

## 9. Security Limitations

- D-07 idle/absolute session timeout values remain unresolved.
- D-08 failed-login threshold and lockout values remain unresolved.
- A Secretary competition-specific assignment model is not present; the baseline allows authorized competition read APIs. This implementation does not invent a future competition restriction.
- No production credential or password recovery mechanism is added.
- No frontend UI or scoring calculation is implemented.
- No correction creation HTTP endpoint is added in this phase; the existing correction repository remains the mutation boundary and must be called only through the future authorized correction service/controller. The authorization service blocks all non-Administrator and blank-reason correction requests.
- PostgreSQL integration results could not be executed locally in this session.

## 10. Unresolved Decisions

- D-07 remains unresolved.
- D-08 remains unresolved.
- D-04 remains Administrator-only correction.
- D-05 remains Secretary correction-history denied.
- No stakeholder policy was invented or modified.

## 11. Completion Gate

Approval is not recommended yet because the PostgreSQL integration suite could not execute. The in-process implementation passes API unit tests, typecheck, lint, and build, and it preserves the existing service/repository boundaries. Judge isolation, Secretary restrictions, and Administrator-only correction authorization need final PostgreSQL verification before approval.
