# Security and Anti-Collusion Requirements

## GYM for Life Competition Judging System

**Document type:** Security Requirements\
**Status:** Revised baseline for review and approval\
**Applies to:** Web application, API, database, authentication, judging
workflow, and administrative operations\
**Related document:** `GYM_for_Life_Judging_System_PRD_EN.md`

------------------------------------------------------------------------

## 1. Purpose

This document defines the mandatory security, access-control,
data-integrity, auditability, and anti-collusion requirements for the
GYM for Life Competition Judging System.

The system must preserve the independence of judges, prevent
unauthorized access and score manipulation, and ensure that competition
data and results remain traceable and recoverable.

These requirements apply to both the user interface and all server-side
operations. A restriction implemented only in the user interface is not
a security control.

## 2. Security Principles

The system shall follow these principles:

1.  **Individual accountability:** Every user must operate through an
    individually assigned account.
2.  **Least privilege:** Each role receives only the permissions
    required to perform its responsibilities.
3.  **Judge independence:** A judge must not be able to view another
    judge's scores or the combined results while judging.
4.  **Server-side enforcement:** Identity, session validity, ownership,
    and authorization must be checked by the server for every sensitive
    operation.
5.  **Immutable final submissions:** A judge cannot change a form after
    successful final submission.
6.  **Traceable corrections:** Any authorized correction must preserve
    the original value and record who changed it, when, and why.
7.  **Data integrity:** Duplicate, incomplete, stale, or unauthorized
    submissions must not silently become confirmed results.
8.  **Recoverability:** Competition data must be backed up and
    recoverable under a documented operational policy.

## 3. Roles and Security Boundaries

The system has three roles:

-   **Judge:** Scores teams using an individually assigned account.
-   **Competition Secretary:** Monitors judging progress and views
    submitted results. The Secretary is read-only with respect to
    scores.
-   **Administrator:** Manages competitions, teams, judge accounts,
    system settings, and authorized score corrections.

### 3.1 Permission Rules

  ---------------------------------------------------------------------------
  Capability                      Judge          Secretary      Administrator
  ------------------ ------------------ ------------------ ------------------
  View competition                  Yes                Yes                Yes
  and team                                                 
  information                                              

  Create or edit                     No                 No                Yes
  competition/team                                         
  information                                              

  View own judging                  Yes                 No                Yes
  progress                                                 

  Create or update                  Yes                 No                 No
  own unsubmitted                                          
  draft                                                    

  Finalize own                      Yes                 No                 No
  scoring form                                             

  View own submitted         No, unless                Yes                Yes
  criterion scores           explicitly                    
                          approved as a                    
                        product feature                    

  View other judges'                 No                Yes                Yes
  scores                                                   

  View judge totals                  No                Yes                Yes

  View                               No                Yes                Yes
  aggregate/final                                          
  results                                                  

  Correct a                          No                 No                Yes
  submitted score                                          

  Manage judge                       No                 No                Yes
  accounts                                                 

  View security and                  No      No by default                Yes
  audit logs                                               

  Export competition                 No                Yes                Yes
  results                                                  

  View active judge                  No      No by default                Yes
  session status                                           

  Deactivate a judge                 No                 No                Yes
  account                                                  
  ---------------------------------------------------------------------------

**Policy decision:** Only the Administrator may correct a submitted
score. The Secretary may view submitted results but must not modify
them. Any future delegation of correction authority requires a formally
approved change to both this document and the PRD.

The Administrator's ability to view results does not permit silent
modification. Every correction must be recorded as defined in Section 8.

## 4. Authentication and Account Security

### 4.1 Dedicated Judge Accounts

-   Every judge must have a dedicated account assigned to one specific
    judge.
-   An account must not be shared between judges.
-   All judging actions must be attributed to the authenticated account.
-   The Administrator is responsible for creating, activating,
    deactivating, and managing judge accounts.
-   A deactivated account must immediately lose the ability to perform
    authenticated operations.

### 4.2 Password Handling

-   Passwords must never be stored in plaintext or in a reversibly
    encrypted form.
-   Passwords must be stored using a modern, appropriately configured
    password-hashing algorithm with a unique salt.
-   Password reset and account recovery processes must not expose
    existing passwords.
-   Authentication secrets must not be written to application logs.

### 4.3 Sign-in Protection

-   Failed sign-in attempts must be logged.
-   Sign-in endpoints must be rate-limited.
-   Repeated failed attempts must trigger a configurable temporary
    lockout or equivalent protective control.
-   The lockout threshold, duration, and account recovery process must
    be configured before production deployment.
-   Error messages must not disclose whether a particular username or
    account exists.

### 4.4 Secure Communication

-   All production client-server communication must use HTTPS with a
    valid TLS configuration.
-   Session credentials must be protected against exposure through URLs,
    logs, or client-side application code.
-   Cookies, if used for session management, must use appropriate
    `Secure`, `HttpOnly`, and `SameSite` settings.
-   Sensitive configuration and secrets must not be committed to source
    control.

## 5. Session Management

### 5.1 One Active Session per Judge

-   Each judge may have only one active authenticated session at a time.
-   When a judge successfully signs in from another device or browser,
    the previously active session must be invalidated.
-   The new session must become the only valid session for that judge.
-   The operation must be atomic on the server so that simultaneous
    sign-ins cannot leave two valid sessions.
-   The previous session must not be able to submit scores, update
    drafts, finalize forms, or perform any other authenticated operation
    after invalidation.

### 5.2 Server-side Session Validation

-   The server must validate session status on every authenticated
    request.
-   Client-side deletion of credentials is not sufficient to invalidate
    a session.
-   A session identifier or token must be revocable.
-   Session invalidation must take effect without waiting for the client
    to refresh its interface.
-   A request made with an invalidated, expired, or revoked session must
    be rejected.

### 5.3 Session Expiration and Logout

-   Sessions must have configurable expiration.
-   Logout must invalidate the session on the server.
-   Expired sessions must not be accepted for sensitive operations.
-   The idle timeout and absolute session lifetime must be decided
    before production deployment.
-   The user interface must clearly indicate when a session has expired
    or has been replaced by a newer login.

### 5.4 Administrator Monitoring

The Administrator must be able to:

-   View the current active-session status of each judge.
-   Review sign-in and sign-out records.
-   Review session replacement and invalidation events.
-   Deactivate a judge account when suspicious activity is detected.

The interface must not expose session tokens or other authentication
secrets.

## 6. Judge Independence and Confidentiality

-   A judge must only be able to access judging functions and
    information required for their work.
-   A judge must not be able to retrieve another judge's criterion
    scores, totals, progress details beyond what the product explicitly
    exposes, or confidential account information.
-   A judge must not see their own total score during judging.
-   A judge must not see aggregate or final competition results during
    judging.
-   Results may be viewed by the Secretary and Administrator according
    to the permission matrix.
-   API endpoints must enforce these restrictions even if a user
    manipulates requests, identifiers, query parameters, or client-side
    state.
-   The system must not expose another judge's scores through hidden
    page data, API responses, cached payloads, exports, or browser
    storage.

## 7. Score Integrity and Submission Controls

### 7.1 Draft and Final Submission

The system distinguishes between an in-progress draft and a final
submitted result.

-   A judge may update their own draft before final submission.
-   Draft data must not be treated as a confirmed result.
-   The server must validate the judge's identity, role, competition,
    team, form state, and score values when saving a draft.
-   A form becomes final only after the server successfully validates
    and accepts the final-submission request.
-   The server must return an explicit success or failure response.
-   The user interface must not display a form as completed merely
    because the judge clicked the submit button.

### 7.2 Final Submission Lock

After successful final submission:

-   The form must be marked as completed.
-   The judge must no longer be able to modify any criterion score in
    that form.
-   The judge must not be able to bypass the lock by sending a direct
    API request.
-   Repeated final-submission requests must not create duplicate
    results.
-   The server must reject attempts to alter a completed form through
    draft-save or other score-update endpoints.
-   Only an authorized Administrator may correct a submitted result
    under Section 8.

### 7.3 Server-side Validation

The server must validate at least:

-   The authenticated user's identity and active session.
-   The user's role and permission for the requested operation.
-   The relationship between the judge, competition, team, and scoring
    form.
-   That the form is in a state that permits the requested operation.
-   That every required criterion has exactly one permitted score before
    final submission.
-   That submitted values belong to the approved scoring scale.
-   That the request is not a duplicate or stale update.
-   That a completed form is not being modified by a judge.

### 7.4 Duplicate and Concurrent Requests

-   Final submission must be idempotent.
-   Each form must have a stable unique identity.
-   A repeated request for the same final submission must return or
    resolve to the existing result rather than create a second result.
-   The server must use transaction-safe operations and appropriate
    uniqueness constraints.
-   Concurrent or stale draft updates must be detected using a version,
    revision, or equivalent concurrency-control mechanism.
-   The system must not silently overwrite a newer valid version with
    stale data.

## 8. Score Corrections

### 8.1 Authorized Role

-   Only the Administrator may correct a submitted score.
-   The Judge and Secretary must not have permission to correct
    submitted scores.
-   The correction endpoint must enforce this restriction on the server.

### 8.2 Required Correction Information

Every correction must record:

-   Competition.
-   Team.
-   Judge.
-   Criterion or score field being corrected.
-   Previous value.
-   New value.
-   Reason for correction.
-   Administrator identity.
-   Correction timestamp.

A correction must not overwrite or erase the historical record of the
original submission.

### 8.3 Correction History and Effective Results

-   The original submission must remain traceable.
-   Each correction must create a new historical record or equivalent
    immutable audit event.
-   The current effective result must reflect the latest authorized
    correction.
-   Secretary views and Excel exports must use the current effective
    result and must make the correction history available to the
    Administrator.
-   The system must retain enough information to reconstruct the
    sequence of changes.

## 9. Audit Logging

### 9.1 Events to Record

The system must record security-sensitive and business-critical events,
including:

-   Successful and failed sign-ins.
-   Sign-outs.
-   Session expiration, replacement, revocation, and invalidation.
-   Judge draft creation and updates, where required for operational
    traceability.
-   Final submission of a scoring form.
-   Rejected attempts to modify a completed form.
-   Score corrections.
-   Changes to competition and team information.
-   Changes to team performance order.
-   Creation, activation, deactivation, and deletion of user accounts.
-   Permission or security-setting changes.
-   Data export events where practical.

### 9.2 Audit Event Fields

Where applicable, each event must include:

-   Unique event ID.
-   Actor/user ID.
-   Action/event type.
-   Timestamp.
-   Competition ID.
-   Team ID.
-   Target record ID.
-   Previous and new values, where applicable.
-   Correction reason, where applicable.
-   Outcome (success or failure).
-   Request or correlation ID, where available.

Sensitive credentials, passwords, session tokens, and unnecessary
personal data must not be written to logs.

### 9.3 Audit Log Protection

-   Ordinary users must not be able to edit or delete security logs.
-   The Administrator may review logs but must not be able to silently
    rewrite historical events through normal application functions.
-   Access to audit logs must itself be controlled and, where practical,
    logged.
-   Log retention duration and archival policy must be approved before
    production deployment.

## 10. Data Protection, Backup, and Recovery

-   Users must not be able to read or modify data outside their
    authorization scope.
-   Competition data and results must be protected against unauthorized
    modification.
-   Backups must be performed on a documented schedule.
-   Backup access must be restricted.
-   Backup integrity must be checked periodically.
-   Recovery procedures must be documented and tested.
-   The project must define Recovery Time Objective (RTO) and Recovery
    Point Objective (RPO) before production deployment.
-   The system must define how incomplete or pending submissions are
    handled after a server failure or power outage.

## 11. Network Disconnection and Synchronization Security

-   The system must clearly distinguish locally pending data from data
    confirmed by the server.
-   A draft that has not been acknowledged by the server must not be
    displayed as a confirmed saved result.
-   Final submission requires a successful server response.
-   After reconnection, the client must verify the server's current form
    state before retrying a submission.
-   Retry operations must be idempotent.
-   The server must reject stale or unauthorized updates.
-   The system must not infer that a final submission failed solely
    because the client did not receive a response; it must query the
    server to determine the authoritative state.
-   Any offline draft persistence mechanism must protect data from
    access by other users of the same device and must be cleared or
    invalidated according to the approved logout and account-switching
    policy.

## 12. Security Acceptance Criteria

The implementation is security-acceptable only when the following tests
pass:

1.  A judge signing in from a second device invalidates the previous
    session.
2.  The invalidated session cannot perform any authenticated or
    sensitive operation.
3.  Simultaneous sign-ins cannot leave two valid sessions for the same
    judge.
4.  A judge cannot retrieve another judge's scores through the UI or
    direct API requests.
5.  A judge cannot view their total score or aggregate results while
    judging.
6.  A judge can update a draft only while the form is in progress and
    the session is valid.
7.  A judge cannot modify a form after successful final submission,
    including by calling the API directly.
8.  Repeated final-submission requests do not create duplicate results.
9.  Only the Administrator can correct a submitted score.
10. Every correction records the previous value, new value, reason,
    actor, and timestamp.
11. The original submission and correction history remain traceable.
12. Unauthorized role and object access attempts are rejected by the
    server.
13. Failed sign-ins are logged and rate-limited.
14. Logout and session expiration invalidate the session server-side.
15. The Administrator can review active judge sessions and relevant
    activity records.
16. Audit logs cannot be edited or deleted by ordinary users.
17. Network interruption and retry do not create duplicate or falsely
    confirmed submissions.
18. Backup and recovery procedures are tested against the approved RTO
    and RPO.

## 13. Decisions Required Before Production

The following operational parameters must be approved and documented:

  -----------------------------------------------------------------------
  Decision                            Required outcome
  ----------------------------------- -----------------------------------
  Session idle timeout                Approved duration

  Absolute session lifetime           Approved duration

  Failed-login threshold              Number of attempts

  Temporary lockout duration          Approved duration and recovery
                                      process

  Audit-log retention                 Retention and archival period

  Backup frequency                    Approved schedule

  RTO                                 Maximum acceptable recovery time

  RPO                                 Maximum acceptable data-loss window

  Offline draft policy                Device persistence and
                                      account-switching behavior

  Network-disconnection procedure     Operational handling during live
                                      judging
  -----------------------------------------------------------------------

These parameters do not change the mandatory security principles in this
document.

## 14. Implementation Notes

-   One-active-session enforcement must be atomic and server-side.
-   Authorization must be enforced at the API/service layer, not only in
    the frontend.
-   Database constraints and transactions should support uniqueness and
    integrity requirements.
-   Final submission and score correction should be implemented as
    explicit domain operations with state validation.
-   Audit events should be generated by trusted server-side operations.
-   Running the application on a local network does not replace
    authentication, authorization, encryption, or audit logging.
-   No software mechanism can completely prevent collusion outside the
    system, including verbal coordination. The system's purpose is to
    reduce opportunities for in-system collusion and improve detection
    and traceability.

## 15. Core Security Principle

Each judge must score independently using an individually assigned
account, must only access authorized information, and must be unable to
modify a form after successful final submission. Any permitted
correction must be performed by the Administrator, preserve the original
submission, and be traceable and reviewable.
