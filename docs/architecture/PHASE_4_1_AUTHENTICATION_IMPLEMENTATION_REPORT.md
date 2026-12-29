# Phase 4.1 Authentication and Session Management Implementation Report

## 1. Executive Assessment

Recommendation: **Approved with the documented credential-provisioning and D-07/D-08 conditions**.

Phase 4.1 implements server-authoritative login, cookie session transport, server-side session validation, logout, revocation state transitions, atomic replacement, and audit event integration. It does not implement scoring, competition workflows, frontend UI, or role authorization guards.

No Prisma model or migration was changed. The existing persistence schema remains intact.

## 2. Architecture Implemented

### Identity

- Authentication identity is derived from the server-side `Session` and associated `User`.
- The API does not accept client identity or role fields as authority.
- Account status is checked on login and every protected request.
- Judge and non-Judge roles are read only from the persisted `User.role`.

### Credentials

- Credentials are verified using Node.js `scrypt` with a random 16-byte salt.
- Password hashes use a parameterized encoded format.
- The API uses a framework-neutral `CredentialVerifier` boundary.
- `AUTH_CREDENTIALS` is an optional JSON environment mapping from immutable account UUID to encoded scrypt credentials.
- Unknown accounts and invalid passwords return the same generic authentication failure.
- Plaintext passwords are not logged or persisted by the application.

The Phase 4 architecture identified that the existing Prisma schema has no credential hash field. This implementation therefore does not silently add a persistence schema field. Production credentials must be provisioned through the approved external credential boundary before production use.

### Sessions

- Session credentials are 32-byte cryptographically random `base64url` values.
- Only a SHA-256 token hash is sent to the Session repository.
- Session transport uses an HTTP-only, strict-SameSite cookie named `gym_session`.
- The cookie is marked `Secure` when `NODE_ENV=production`.
- Protected requests derive the principal only from the cookie and server Session record.
- The existing one-active-session partial unique index and atomic User-row replacement remain in use.

### Session Validation

Every protected request:

1. Reads the cookie.
2. Hashes the opaque token.
3. Finds the server Session.
4. Requires `ACTIVE` status.
5. Loads and validates the associated active User.
6. Applies optional D-07 lifetime policy if configured.
7. Touches last activity for an accepted session.
8. Builds the server-derived principal.

Invalid, replaced, revoked, logged-out, expired, and account-inactive sessions receive a generic authentication rejection.

### CSRF

- State-changing login and logout requests use an Origin guard.
- Cross-origin requests are rejected when `Origin` conflicts with `PUBLIC_API_ORIGIN`.
- If `PUBLIC_API_ORIGIN` is unset, the guard compares the Origin with the API host.
- Cookie transport uses `SameSite=Strict`.

## 3. Exact Files Changed

### API implementation

- `apps/api/src/app.module.ts`
- `apps/api/src/environment.ts`
- `apps/api/src/auth/auth.controller.ts`
- `apps/api/src/auth/auth.module.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/auth-principal.ts`
- `apps/api/src/auth/credential-verifier.ts`
- `apps/api/src/auth/session-policy.ts`
- `apps/api/src/auth/failed-login-protection.ts`
- `apps/api/src/auth/session-cookie.ts`
- `apps/api/src/auth/session.guard.ts`
- `apps/api/src/auth/csrf.guard.ts`
- `apps/api/src/auth/redaction.ts`

### Tests

- `apps/api/jest.config.cjs`
- `apps/api/src/auth/auth.controller.test.ts`
- `apps/api/src/auth/auth.service.test.ts`
- `apps/api/src/auth/credential-verifier.test.ts`
- `apps/api/src/auth/redaction.test.ts`
- `packages/database/src/PersistenceRemediation.integration.test.ts`

### Domain and database repository

- `packages/domain/src/index.ts`
- `packages/database/src/PrismaRepositories.ts`
- Added conditional `touchIfActive` and `invalidateIfActive` repository operations so concurrent replacement cannot be overwritten by stale request activity or logout.
- Added an active-account check inside the session replacement transaction.

### Configuration

- `apps/api/.env.example`
- `.env.example`

No existing persistence migration or Prisma model was changed.

## 4. API Endpoints Introduced

| Endpoint | Method | Authentication | Purpose |
|---|---|---|---|
| `/auth/login` | POST | Public | Verify account credentials and create/replace a server session |
| `/auth/logout` | POST | Session cookie | Invalidate the current server session and clear the cookie |
| `/auth/me` | GET | Session cookie | Return server-derived user role and identity summary |

Login responses do not expose the raw session token or session ID. The raw token is delivered only through the secure cookie.

Logout uses the server principal and does not accept a target account or session ID from the client.

## 5. Session Lifecycle Behavior

| Event | Result |
|---|---|
| Login | Creates an `ACTIVE` Session and stores only its token hash |
| Judge login on another device | Existing active Session becomes `REPLACED` atomically |
| Concurrent Judge login | User-row lock and partial unique index preserve exactly one active Session |
| Logout | Current Session becomes `LOGGED_OUT` |
| Account deactivation | Authentication rejects the account and session is revoked |
| Revocation | Session becomes `REVOKED` |
| Configured expiration | Session becomes `EXPIRED` |
| Replaced/revoked/logout/expired request | Protected request is rejected with generic authentication failure |

The D-07 idle and absolute lifetime values are not set. `SESSION_IDLE_TIMEOUT_MS` and `SESSION_ABSOLUTE_LIFETIME_MS` are optional and enforce a timeout only when both stakeholder configuration and corresponding deployment policy exist.

## 6. Security Decisions and Rationale

- Opaque random tokens prevent predictable session credentials.
- SHA-256 token hashes prevent raw session credentials from being stored in PostgreSQL.
- Scrypt password verification uses a unique salt and timing-safe comparison.
- Generic login errors prevent account existence disclosure.
- Cookie credentials use HTTP-only, Strict-SameSite, and Secure-in-production attributes.
- Origin checking adds a CSRF boundary for state-changing requests.
- Audit event payloads exclude passwords, raw tokens, and token hashes.
- Session replacement continues to use the existing database transaction and unique index.
- Protected request validation occurs before role or resource work.

## 7. Tests Added and Actual Results

### API unit tests

Result: **4 suites passed, 9 tests passed**

Covered:

- scrypt password hash verification;
- unique salts;
- invalid and unknown credential rejection;
- valid login;
- generic invalid credential failure;
- revoked/invalid session rejection;
- logout invalidation;
- formerly active/replaced session rejection;
- sensitive-data redaction;
- client-supplied user, role, and Judge identity tampering.

### PostgreSQL integration tests

Result: **18 tests passed, 0 failed**

Covered:

- runtime/migration role separation;
- protected update/delete/TRUNCATE rejection;
- concurrent session replacement;
- exactly one active Session invariant;
- session lookup by token hash;
- invalidation/revoke behavior;
- conditional invalidation cannot resurrect a replaced session;
- deactivated accounts cannot create replacement sessions;
- existing draft, submission, correction, audit, and operational guarantees.

The session lookup test and concurrent replacement test were added to the existing PostgreSQL integration suite.

## 8. D-07 and D-08 Configuration Dependencies

### D-07 — unresolved

Required stakeholder output:

- idle timeout duration;
- absolute lifetime duration;
- production precedence and environment deployment policy.

Implemented configuration boundaries:

- `SESSION_IDLE_TIMEOUT_MS`;
- `SESSION_ABSOLUTE_LIFETIME_MS`.

No duration is selected. If omitted, the server does not invent a timeout.

### D-08 — unresolved

Required stakeholder output:

- failed-login threshold;
- lockout/equivalent-control duration;
- scope and account recovery process.

Implemented configuration boundaries:

- `AUTH_FAILED_LOGIN_THRESHOLD`;
- `AUTH_LOCKOUT_DURATION_MS`.

No threshold or lockout duration is selected.

The failed-login protection is process-local and is only enabled when both values are supplied. It is not a production distributed lockout mechanism until a shared store and recovery process are approved.

### Missing Credential Configuration

`AUTH_CREDENTIALS` is the only implemented credential provider configuration for this phase. It requires:

- immutable account UUID keys;
- pre-generated scrypt encoded values;
- secret-manager or deployment-injection handling;
- a production account credential provisioning and recovery policy.

No plaintext credentials are included in repository configuration.

## 9. Verification Commands

Actual results:

- `pnpm db:generate`: passed; Prisma Client generated.
- `pnpm --filter @repo/database db:validate`: passed.
- `pnpm --filter @repo/database db:deploy`: passed; no pending migrations.
- `pnpm --filter @repo/database test`: 18 passed, 0 failed.
- `pnpm --filter @repo/api test -- --runInBand`: 9 passed, 0 failed.
- `pnpm --filter @repo/api typecheck`: passed.
- `pnpm typecheck`: 10 tasks passed.
- `pnpm --filter @repo/api lint`: passed.
- `pnpm --filter @repo/database lint`: passed.
- `pnpm lint`: passed across all workspace packages.
- `pnpm test`: 18 database tests and 9 API tests passed in workspace run (when environment is configured).
- `pnpm build`: 6 tasks passed.
- `pnpm format:check`: not clean; repository-wide formatting differences remain across 77 existing or touched files.

## 10. Remaining Risks and Limitations

1. The existing persistence schema does not contain credential hashes. A production credential provisioning mechanism requires approval and deployment.
2. D-07 timeout values and D-08 thresholds remain unresolved.
3. D-08 protection is process-local and does not coordinate replicas or restarts.
4. Password recovery/reset behavior is not implemented or approved.
5. Session activity uses the existing `lastActivityAt` field, but idle timeout enforcement is dormant unless D-07 is configured.
6. Cookie CSRF protection relies on Origin validation and Strict-SameSite; HTTPS termination and trusted proxy configuration must be operationally verified.
7. The one-active-session invariant applies at the database level; distributed login ordering remains defined by database transactions.
8. Audit append success may block login/session operations if the audit repository fails. This is fail-visible rather than silently losing authentication evidence.
9. Conditional activity and invalidation operations prevent stale validation/logout operations from resurrecting or changing a concurrently replaced session.
9. Conditional activity and invalidation operations prevent stale validation/logout operations from resurrecting or changing a concurrently replaced session.

## 11. Requirements Traceability

| Requirement | Result |
|---|---|
| AUTH-01 | Dedicated account lookup and server-derived identity implemented |
| AUTH-02 | Atomic replacement with existing partial unique Session index |
| AUTH-03 | Session lookup and status validation on protected requests |
| AUTH-04 | Logout and expiration/revoke state transitions |
| AUTH-05 | Configurable failed-login boundary and generic login failure; no policy values invented |
| AUTHZ-01 foundation | Session and account guard established; role authorization guard implementation is deferred |
| SEC-01 | Authentication/session audit events integrated |
| SEC-02 | Existing append-only AuditEvent repository remains immutable |
| SEC-04 | Backup/recovery remains outside this phase |
| UX-03 foundation | Session replacement and invalidity return generic authentication outcomes |

## 12. Completion Gate

The authentication implementation satisfies the server-authoritative, server-session-validation, revoked-session rejection, concurrent replacement, and persistence-preservation gates.

Authorization implementation and frontend UI were not started.
