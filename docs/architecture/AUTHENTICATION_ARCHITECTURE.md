# Authentication Architecture

## 1. Purpose

This document defines the architecture for user authentication, server-authoritative identity, credential verification, and authentication failure handling for the GYM for Life Judging System.

It is a specification only. D-07 and D-08 remain unresolved and are represented as configurable policy dependencies. This document does not change the persistence schema or implement application code.

## 2. Security Invariants

The authentication architecture must satisfy these invariants:

1. The server, not the client, establishes the authenticated principal.
2. Role and judge identity must be derived only from the authenticated account and server session.
3. Every protected operation validates session, account status, role, and resource scope.
4. Credential secrets and session secrets are never exposed in logs, URLs, responses, or audit payloads.
5. Only the server runtime role may access session validation and credential-verification services.
6. A replaced, revoked, logged-out, expired, or inactive-account session cannot authenticate a request.
7. Authentication events are audited without recording passwords or raw session credentials.

## 3. Account and Credential Model

### 3.1 Account Identity

The existing `User` model is the account identity record. It contains the immutable user ID, role, judge number, display name, and `ACTIVE` or `DEACTIVATED` account status.

The account role is server-controlled and must not be accepted from an API client or browser. The client may request navigation, but the server must determine:

- authenticated user ID;
- role;
- account status;
- active JudgeAssignment records;
- whether the account is assigned to the requested competition.

Judge accounts must be individually assigned and must not be shared.

### 3.2 Credential Verification

Authentication must use a credential-verification service that:

- accepts a unique account identifier and presented secret;
- performs account lookup by immutable account identity or an approved unique login identifier;
- uses a modern password-hashing algorithm with a unique salt;
- performs verification without comparing or logging plaintext passwords;
- treats unknown-account and known-account sign-in failures as indistinguishable to the client;
- returns a success/failure result, never a password or stored credential.

The credential representation is outside the current domain model. The domain must depend on a framework-neutral verification interface, not on password implementation details.

Password reset and recovery are not implementation workflows in this phase. They must not expose existing passwords or replace account identity. Production recovery behavior requires a separate approved security design.

### 3.3 Credential Store Gap

The current persistence schema stores users but does not show a credential-hash field or credential-verification record. This is a Phase 4 implementation prerequisite:

- a credential verification mechanism must be provisioned before authentication can be used;
- any future schema addition requires a separate persistence change and migration approval;
- this architecture phase must not silently alter the existing persistence schema.

## 4. Sign-in Flow

1. Accept the account identifier and credential over HTTPS.
2. Generate a request correlation ID.
3. Apply the configurable sign-in protection policy.
4. Look up the account using a server-controlled identifier.
5. Verify the account is `ACTIVE` and the credential is valid.
6. Atomically create or replace the active session for the user.
7. Issue the client credential only after session creation succeeds.
8. Return a success response containing no role-derived secrets and no session record details.

For a Judge, successful sign-in also:

- locks or verifies the server-side User record;
- revokes or replaces the prior active session;
- creates exactly one new `ACTIVE` Session;
- preserves the partial unique active-session database invariant.

For non-Judge roles, server policy may retain or create server-managed sessions. The one-active-session invariant applies to every applicable account if the administrator/session model uses one session per user, but it is mandated specifically for Judges.

If simultaneous sign-ins for the same Judge occur, the server must serialize replacement and allow exactly one current `ACTIVE` session. The losing login receives a replacement outcome or a clear session conflict, but must not receive access to protected resources.

## 5. Server-Side Principal Resolution

Each protected request must derive an authentication principal:

- raw transport credential;
- hash of the raw credential;
- matching Session record;
- Session status;
- associated User;
- User account status;
- server-stored role;
- last-activity and lifetime policy evaluation.

The session token is an opaque credential. The database stores only its hash. The raw token must never be placed in the URL, query string, application log, audit event, or API response.

The principal is accepted only when all relevant checks succeed:

- session exists;
- session status is `ACTIVE`;
- associated user exists;
- account status is `ACTIVE`;
- the session is within approved idle and absolute lifetime policy;
- the session hash is valid for the presented credential.

Expired or invalid session handling must be independent of UI state and must occur before role or business authorization.

## 6. Session Transport

Production client-server communication must use HTTPS with valid TLS.

If cookies are used:

- use `Secure`;
- use `HttpOnly`;
- use an approved `SameSite` policy;
- scope the cookie to the application origin;
- ensure logout invalidates the cookie and server-side session.

Cookie use also requires CSRF protection for state-changing operations. Authorization remains server-side even if a browser credential is used.

Alternative bearer transport is permitted only if it has comparable secrecy, revocation, and leakage protections. Session credentials must not be included in URLs or event payloads.

## 7. Session Policy Configuration

### D-07: Session Timeout

The architecture requires configurable policy inputs for:

- idle timeout;
- absolute lifetime;
- the source and precedence of environment or configuration values;
- expiry checks on every authenticated request;
- configuration validation at startup;
- an audit event on timeout when timeout processing is observable.

No idle timeout or absolute lifetime duration is selected by this architecture.

### D-08: Failed Sign-in Protection

The architecture requires configurable policy inputs for:

- failed attempt threshold;
- temporary lockout or equivalent protective-control duration;
- account recovery process;
- reset behavior after successful verification;
- whether controls apply per account, source, or another approved scope.

No threshold or lockout duration is selected by this architecture.

Both D-07 and D-08 require stakeholder approval before production configuration.

## 8. Authentication Error Handling

Authentication failures must use:

- `401 Unauthorized` for missing, invalid, expired, replaced, revoked, logged-out, or otherwise unauthenticated sessions;
- `403 Forbidden` for an authenticated principal that lacks role or object permission;
- no success-shaped fallback;
- a generic sign-in error for invalid credentials;
- no account existence, role, or session information in sign-in responses.

Protected APIs must reject before returning data. Error bodies must use stable generic codes and must not include:

- passwords;
- raw or hashed session credentials;
- credential-verification exceptions;
- database details;
- other users' account or session information;
- internal stack traces.

The UI may translate authentication outcomes into replacement, expiry, logout, or retry messages, but UI state is not authoritative.

## 9. Security Event Logging

Authentication and session operations must create append-only `AuditEvent` records through the trusted audit service. Applicable events include:

- sign-in success;
- sign-in failure;
- sign-in rate-limit or protective-control event;
- session creation;
- session replacement;
- session revoke;
- session logout;
- session expiration;
- account deactivation;
- protected-operation rejection due to invalid session;
- account activation/deactivation by an Administrator.

Applicable audit fields are actor ID where known, event type, timestamp, outcome, target account or session ID, reason, and request/correlation ID.

Audit events must not contain raw credentials, password hashes, session tokens, or token hashes.

## 10. Integration with Existing Persistence

The existing Session aggregate provides:

- `tokenHash`;
- `ACTIVE`, `REPLACED`, `REVOKED`, `LOGGED_OUT`, and `EXPIRED` statuses;
- creation and activity timestamps;
- invalidation timestamp and reason;
- partial unique active-session enforcement;
- atomic replacement by locking the User row.

Authentication must use these fields consistently:

- replacement sets the prior session to `REPLACED`;
- logout sets the current session to `LOGGED_OUT`;
- account deactivation revokes applicable sessions;
- timeout processing sets sessions to `EXPIRED`;
- administrative revocation sets sessions to `REVOKED`.

Existing database privilege boundaries remain mandatory: runtime operations use `gym_app_runtime`; migration credentials are not available to authentication runtime code.

## 11. Implementation Risks and Missing Requirements

1. The persistence model has no visible credential secret or credential-hash field; credential infrastructure must be specified and approved before implementation.
2. D-07 and D-08 are unresolved and must not become constants or silent defaults.
3. Sign-in identifiers and uniqueness scope are not specified. Judge number is a display/assignment concern, not necessarily a login identifier.
4. Password recovery and account lockout recovery are missing from the requirements.
5. Session expiry based on idle and absolute lifetime is policy-dependent.
6. Browser/session CSRF behavior must be selected consistently with cookie transport.
7. Session monitoring is approved but requires secure summary/read models that never expose raw credentials.
