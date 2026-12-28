# Session Lifecycle

## 1. Purpose

This document specifies normal login, concurrent login, replacement, logout, revocation, timeout, account-deactivation, invalid-session, and invalidation behavior.

The existing database invariant is preserved: at most one `ACTIVE` Session may exist for a user. D-07 timeout values and D-08 failed-login values remain unresolved.

## 2. Session States

| State | Meaning |
|---|---|
| `ACTIVE` | Server session is currently valid, subject to account status and configured lifetime policy |
| `REPLACED` | A successful newer login for the same user superseded this session |
| `LOGGED_OUT` | The session was invalidated by an explicit logout |
| `REVOKED` | An administrator or server security operation invalidated the session |
| `EXPIRED` | Idle or absolute lifetime policy expired the session |

The database already defines these states and a partial unique active-session index.

## 3. Normal Login

1. The sign-in endpoint receives a credential over HTTPS.
2. The server performs a generic, configurable failed-sign-in policy.
3. It verifies the credential and account status.
4. It atomically replaces or creates the active session for the user.
5. It stores only a hash of the opaque session credential.
6. It creates a session success audit event.
7. It returns the session credential to the approved transport.

Login success does not grant protected-resource access until the next request passes session validation.

### Judge Login

For a Judge account:

- the User row is serialized;
- existing `ACTIVE` sessions are replaced;
- the new Session is created;
- exactly one active session remains;
- the prior session is marked `REPLACED` with a timestamp and reason;
- both the replacement and audit evidence are committed through server operations.

## 4. Concurrent Login

Concurrent login for the same Judge is serialized by locking the server-side User record.

One successful login creates the final `ACTIVE` Session. The other concurrent login:

- completes only within the serialized operation;
- replaces or observes the newly active session according to server ordering;
- cannot produce two active sessions;
- must not permit its session credential to remain valid after the final replacement.

The database's partial unique index is an independent invariant. Session replacement must not depend on UI timing or client-side deletion.

## 5. Session Replacement

Replacement occurs when a Judge successfully signs in again.

Required behavior:

- old `ACTIVE` Session -> `REPLACED`;
- set invalidation timestamp and reason;
- create new `ACTIVE` Session;
- preserve only one active session;
- audit session replacement;
- reject a request using the old credential on the next server validation.

The old device must receive a clear session-replaced outcome rather than protected data. Replacement does not imply an account deactivation or credential reset.

## 6. Logout

Logout applies to the credential associated with the current request:

1. Resolve the current server session.
2. Verify that the session is server-managed and attributable to the user.
3. Mark the current session `LOGGED_OUT`.
4. Set invalidation timestamp and reason.
5. Audit sign-out.
6. Remove or invalidate the client transport credential.

Logout must be idempotent:

- logging out an already logged-out/revoked/expired session does not expose protected data;
- no different account's session may be logged out from an endpoint parameter;
- logout does not require a second successful authentication.

## 7. Administrative Revocation

An Administrator may revoke a Judge or account session through a server operation:

- mark applicable `ACTIVE` sessions `REVOKED`;
- set invalidation timestamp and reason;
- audit the operation;
- reject subsequent requests using those session credentials.

Administrative session monitoring must not expose raw session identifiers or token hashes. Review APIs return status summaries, timestamps, and lifecycle reasons.

## 8. Account Deactivation

Account deactivation takes effect immediately at the server:

1. set the User account status to `DEACTIVATED`;
2. revoke or invalidate applicable `ACTIVE` sessions;
3. audit account deactivation;
4. reject authenticated operations even if a browser or client still holds a credential.

A deactivated account may not create a replacement session until reactivated by an Administrator. Reactivation must also be audited.

## 9. Expiration

Expiration policy is configured externally and uses D-07 as a policy dependency.

The session is invalid if:

- it is not `ACTIVE`;
- it is idle beyond the approved idle timeout;
- it exceeds the approved absolute lifetime;
- the account is not `ACTIVE`.

On expiry detection:

- change the session status to `EXPIRED`;
- set invalidation timestamp and reason;
- audit the expiration where observable;
- return `401` to protected requests.

The idle and absolute timeout values are deliberately unspecified.

## 10. Invalid Session Behavior

Invalid session categories include:

- missing credential;
- unknown or malformed credential;
- session not found;
- session already `REPLACED`;
- session `REVOKED`;
- session `LOGGED_OUT`;
- session `EXPIRED`;
- associated account `DEACTIVATED`;
- malformed transport credential.

For every category:

- reject before role or business authorization;
- return a generic `401`;
- do not return session, account, role, or target-record details;
- record a security event where practical;
- allow the UI to request sign-in or explain replacement/expiry using a generic outcome.

Malformed or unknown credentials must not provide an oracle that distinguishes valid, replaced, logged-out, or expired sessions.

## 11. Every Protected Request

The request validation sequence is:

1. obtain and validate transport credential;
2. derive a token hash;
3. find the associated server Session;
4. verify `ACTIVE` status;
5. verify account status;
6. evaluate D-07 lifetime policy;
7. update activity only for an accepted authenticated request or according to policy;
8. resolve server role;
9. enforce role and resource guards;
10. execute or reject the operation.

No operation may trust a client-provided user, role, session ID, Judge number, or Judge identity.

## 12. Security Event Integration

Session lifecycle events must integrate with the append-only `AuditEvent` model:

| Transition | Required evidence |
|---|---|
| Login success | Actor/account, timestamp, outcome, correlation ID |
| Login failure | Account target if safely known or generic target context, outcome, source/correlation ID |
| Replacement | Old and new server-side session IDs, with no raw token or token hash |
| Logout | Account/session server ID, outcome, correlation ID |
| Revocation | Actor Administrator, target account/session, reason, outcome |
| Expiration | Session/account target, reason, outcome |
| Account deactivation | Administrator actor, target account, reason if applicable |

Session tokens and token hashes must not be written to audit event text or logs.

## 13. State Transition Diagram

```text
                         Successful login
                     ┌────────────────────────┐
                     ▼                        │
[No Session] ──────> ACTIVE <────────────────┘
                       │
       ┌───────────────┼───────────────┬───────────────┐
       │               │               │               │
New login          Logout        Revocation      Timeout
       │               │               │               │
       ▼               ▼               ▼               ▼
 REPLACED        LOGGED_OUT        REVOKED         EXPIRED
```

## 14. Concurrency and Persistence Constraints

The following existing database behavior must be preserved:

- partial unique index permits only one `ACTIVE` Session per user;
- replacement locks the User row and performs revoke-old/create-new atomically;
- concurrent login tests must continue to result in exactly one active session;
- account and session mutations must use the runtime database boundary;
- Session status changes must not expose or alter the raw session credential.
