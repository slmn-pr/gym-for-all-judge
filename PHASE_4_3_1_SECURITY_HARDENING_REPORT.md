# Phase 4.3.1 - Security Hardening Report

## 1. Executive Summary

F-01, Protected Route Role Metadata Fail-Open, was addressed. The role guard now denies protected routes that have neither explicit role metadata nor explicit public metadata. Public routes are explicitly marked with `@Public()`, and public metadata never overrides explicit role metadata.

The route audit found all current protected routes explicitly authenticated and role-authorized after the hardening changes. The existing Judge, Secretary, and Administrator boundaries remain unchanged.

Result: **F-01 is resolved**.

## 2. Original F-01 Finding

The original review found that `RolesGuard.canActivate()` returned `true` when no role metadata was present. This allowed a route with session/role guards to become authorization-neutral if `@Roles(...)` was omitted.

## 3. Root Cause

The guard treated an empty or missing metadata result identically to an allow result:

- missing `@Roles(...)`;
- public status not modeled separately;
- no explicit public/protected route classification.

The implementation had no dedicated public-route mechanism, so a future route could silently omit role metadata and receive access.

## 4. Files Changed

- `apps/api/src/authorization/role.guard.ts`
  - added explicit public metadata handling;
  - explicit role metadata takes precedence over public metadata;
  - missing role and public metadata denies access;
  - missing principal returns `401`; authenticated missing-role-metadata returns `403`.

- `apps/api/src/authorization/public.decorator.ts`
  - added the dedicated `@Public()` metadata mechanism.

- `apps/api/src/auth/auth.controller.ts`
  - marked login as public;
  - added explicit role metadata and `RolesGuard` to logout and `/auth/me`.

- `apps/api/src/health/health.controller.ts`
  - marked health as public.

- `apps/api/src/authorization/authorization.test.ts`
  - added actual `Reflector` and metadata-resolution guard integration tests.

No Prisma schema, migration, database role, append-only protection, UI, credential, scoring, competition, or correction workflow files were changed.

## 5. Implementation Details

The guard now evaluates metadata in this order:

1. If `@Roles(...)` is present:
   - empty role metadata denies;
   - missing principal returns `401`;
   - principal role outside the role list returns `403`;
   - matching server-derived principal role returns `true`.
2. Otherwise, if `@Public()` is present:
   - the route is allowed according to its other route guards.
3. Otherwise:
   - missing principal returns `401`;
   - authenticated principal returns `403`.

Role metadata always wins when a route is accidentally marked both public and role-protected. Public metadata does not remove `SessionGuard`, `CsrfOriginGuard`, or `RolesGuard` if those guards are configured on the route.

Authorization still uses `request.auth.role` and `request.auth.userId`, both derived by `SessionGuard` from the server session and account. Client role and identity fields remain irrelevant.

## 6. Public-Route Security Design

The only intended public routes are:

- `POST /auth/login`
  - explicitly `@Public()`;
  - still protected by `CsrfOriginGuard`.

- `GET /health`
  - explicitly `@Public()` at controller level;
  - intentionally contains no session or role guard.

Public status is metadata only. It does not grant protected route access and does not override `SessionGuard` or `RolesGuard`. An accidentally public route that also lacks role metadata will only be public by explicit declaration.

## 7. Protected-Route Audit Results

| Route | Authentication guard | Role metadata | Audit result |
|---|---|---|---|
| `POST /auth/login` | `CsrfOriginGuard` only | `@Public()` | Public |
| `POST /auth/logout` | `SessionGuard`, `RolesGuard`, `CsrfOriginGuard` | Judge, Secretary, Administrator | Pass |
| `GET /auth/me` | `SessionGuard`, `RolesGuard` | Judge, Secretary, Administrator | Pass |
| `GET /health` | None | `@Public()` | Public |
| `GET /competitions/:competitionId` | `SessionGuard`, `RolesGuard` | Judge, Secretary, Administrator | Pass |
| `GET /competitions/:competitionId/teams` | `SessionGuard`, `RolesGuard` | Judge, Secretary, Administrator | Pass |
| `GET /competitions/:competitionId/forms/:formId` | `SessionGuard`, `RolesGuard` | Judge, Administrator | Pass |
| `GET /competitions/:competitionId/submissions/:submissionId/effective` | `SessionGuard`, `RolesGuard` | Secretary, Administrator | Pass |
| `GET /competitions/:competitionId/submissions/:submissionId/corrections` | `SessionGuard`, `RolesGuard` | Administrator | Pass |

No route was found with role metadata missing while also configured as protected. No alternative route was found to expose a protected resource outside these controllers.

Judge ownership and cross-competition checks in `ResourceAuthorizationService` remain unchanged and continue to reject mismatched Judge assignments and competition scopes.

## 8. Regression Test Cases and Actual Results

Command:

```text
pnpm --filter @repo/api test -- --runInBand
```

Actual result: 5 suites passed, 29 tests passed, 0 failed.

Guard integration cases added:

- authenticated principal, route without role metadata: denied `403`;
- unauthenticated principal, unannotated protected route: denied `401`;
- unauthenticated principal, explicitly protected route: denied `401`;
- authenticated Judge, Judge-authorized route: allowed;
- Judge, Administrator-only route: denied `403`;
- Secretary, Administrator correction route: denied `403`;
- Administrator, Administrator-authorized route: allowed;
- explicitly public endpoint: allowed;
- public metadata plus explicit Administrator role metadata: Judge denied, demonstrating that public metadata cannot override protected roles.

The tests use `Reflector` with real Nest metadata attached to test methods, not only isolated policy-function calls.

## 9. Full Verification Results

### API unit and guard tests

Command:

```text
pnpm --filter @repo/api test -- --runInBand
```

Result: 5 suites passed, 29 tests passed.

### PostgreSQL integration tests

Commands:

```text
$env:DATABASE_URL='postgresql://gym_app_runtime:gym_runtime_change_me@localhost:5432/gym_for_all?schema=public'
$env:MIGRATION_DATABASE_URL='postgresql://gym_app_migration:gym_migration_change_me@localhost:5432/gym_for_all?schema=public'
pnpm --filter @repo/database db:validate
pnpm --filter @repo/database db:deploy
pnpm --filter @repo/database test
```

Actual results:

- Prisma schema valid;
- 3 migrations found, no pending migrations;
- PostgreSQL integration suite: 19 passed, 0 failed.

PostgreSQL coverage continued to confirm runtime/migration separation, protected-table mutation denial, correction/audit immutability, session invalidation, and Judge assignment isolation.

### Workspace tests

Command:

```text
$env:DATABASE_URL='postgresql://gym_app_runtime:gym_runtime_change_me@localhost:5432/gym_for_all?schema=public'
$env:MIGRATION_DATABASE_URL='postgresql://gym_app_migration:gym_migration_change_me@localhost:5432/gym_for_all?schema=public'
pnpm test
```

Result: 6 tasks successful. Database: 19 passed. API: 5 suites, 29 tests passed.

### Typecheck

Command:

```text
pnpm typecheck
```

Result: 10 tasks successful.

### Lint

Command:

```text
pnpm lint
```

Result: 6 tasks successful.

### Build

Command:

```text
pnpm build
```

Result: 6 tasks successful.

## 10. Remaining Risks and Limitations

F-01 has been resolved. The original F-02, F-03, and F-04 findings remain outside this phase:

- D-07 session timeout values remain unresolved;
- D-08 failed-login protection values remain unresolved;
- production credential provisioning remains unresolved;
- no live deployed HTTP server test was performed;
- the correction HTTP workflow remains future implementation scope.

These items do not alter the F-01 fix and were not implemented.

## 11. Decision Preservation

- D-04: preserved. Only the Administrator role retains the correction capability.
- D-05: preserved. Competition Secretaries remain denied correction history and correction operations.
- D-07: preserved unresolved. No timeout values or defaults were added.
- D-08: preserved unresolved. No failed-login threshold or lockout duration was added.

## 12. Final Recommendation

**Approved for F-01 Security Hardening**

Acceptance criteria are satisfied:

- missing role metadata denies authenticated and unauthenticated access;
- public endpoints require explicit `@Public()` metadata;
- public metadata cannot override explicit protected role metadata;
- current protected routes have explicit authentication and role guards;
- existing role boundaries and Judge isolation remain intact;
- API, PostgreSQL, workspace, typecheck, lint, and build verification passed.
