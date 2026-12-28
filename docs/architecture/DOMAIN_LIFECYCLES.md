# Domain Lifecycles

## Purpose

This document describes allowed lifecycle states and transitions. It does not
implement the state machines or define open policies.

## Competition Lifecycle

The approved requirements do not define Planning, Active, Closed, Archived, or
Cancelled as competition business states. The proposed state diagram is removed.
No lifecycle transition should be implemented from this design without an
approved requirement.

Stable transitions that can be modeled:

- Administrator creates a competition.
- Administrator edits competition information while edits are permitted.
- Administrator manages teams and judge assignments.
- Team-order changes are authorized and audited.
- Retention and archival transition rules require D-06.

References: `PRD_EN.md` sections 4.1 and 5, `Security_and_Anti-Collusion_Requirements_EN.md`
section 9.1, traceability `COMP-01`, `TEAM-03`.

## Team Lifecycle

The source baseline has no explicit lifecycle state for a team. The domain
should initially model active and inactive status because the Administrator
must activate and deactivate team records in `PRD_EN.md` section 4.1.

```mermaid
stateDiagram-v2
  [*] --> Inactive
  Inactive --> Active
  Active --> Inactive
```

Additional transition rules about removing or deleting a team are not defined.
Destructive behavior must remain unresolved until product approval.

## Judge Assignment Lifecycle

The approved baseline requires Administrator activation/deactivation of judge
accounts and competition assignment. It does not define Suspended or Removed
assignment states.

**Approved business status:** Active or Inactive.

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Inactive
  Inactive --> Active
```

See `PRD_EN.md` sections 4.1-4.2 and `Security_and_Anti-Collusion_Requirements_EN.md`
section 4.1.

## User Account Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Deactivated
  Deactivated --> Active
```

Required invariants:

- deactivation takes effect server-side;
- a deactivated account immediately loses authenticated operation capability;
- account creation, activation, and deactivation are audited;
- login secrets are never exposed or logged;
- password and recovery behavior remain security implementation concerns.

References: `Security_and_Anti-Collusion_Requirements_EN.md` sections 4.1-4.4
and 9.1. Traceability: `AUTH-01`, `SEC-01`.

## Session Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Active
  Active --> Replaced
  Active --> Revoked
  Active --> LoggedOut
  Active --> Expired
  Replaced --> [*]
  Revoked --> [*]
  LoggedOut --> [*]
  Expired --> [*]
```

Allowed transitions:

- successful login creates or activates a server session;
- login by another device or browser for a Judge replaces the prior active
  session atomically;
- logout revokes the session;
- expiration revokes the session;
- account deactivation revokes applicable sessions;
- every authenticated request validates the current session state.

Idle timeout and absolute lifetime values require D-07. Failed-login lockout
behavior requires D-08. Traceability: `AUTH-02`, `AUTH-03`, `AUTH-04`.

## Scoring Form Lifecycle

```mermaid
stateDiagram-v2
  [*] --> NotStarted
  NotStarted --> InProgress: open/create draft
  InProgress --> InProgress: save acknowledged draft
  InProgress --> Completed: validate and accept final submission
  Completed --> [*]

  InProgress --> NotStarted: only if an explicitly approved rollback exists
```

The source baseline does not permit an in-progress draft to move back to
Not Started. The rollback transition above is not approved and must not be
implemented unless explicitly added to requirements.

### State Definitions

**Not Started:** no server-confirmed scoring draft exists.

**In Progress:** an acknowledged server draft exists, but the form has not
been successfully finalized.

**Completed:** the server accepted final submission and locked the form.

The UI must distinguish local pending changes from server-acknowledged draft
state. The UI must never infer Completed from a submit button click.

References: `PRD_EN.md` sections 7.1-7.4, 11.3, and 14;
`Security_and_Anti-Collusion_Requirements_EN.md` sections 7.1-7.4;
traceability `SCORE-04`, `SCORE-05`, `SYNC-02`, `SYNC-03`.

### In-Progress Operations

Allowed:

- create or update the judge's own draft;
- save a permitted criterion value;
- identify missing or invalid required values;
- change drafts subject to active session and revision validation.

Rejected:

- finalization before every required criterion has exactly one permitted
  value;
- a draft update by a non-owner;
- a draft update by an invalid session;
- a stale draft update that would overwrite a newer server version.

References: `PRD_EN.md` sections 7.2-7.4 and
`Security_and_Anti-Collusion_Requirements_EN.md` sections 7.1-7.4.

### Completion Transition

Before completion:

1. verify active authenticated session;
2. verify the Judge role and form ownership;
3. verify competition, team, judge, and form relationships;
4. verify the form is In Progress;
5. verify all required criteria;
6. verify every score belongs to the approved scale;
7. verify idempotency and no existing conflicting final submission;
8. create or confirm one immutable final submission;
9. transition the form to Completed;
10. record submission time and audit event.

No total calculation may be implemented until D-02 approves formula and
precision.

References: `PRD_EN.md` section 7.3,
`Security_and_Anti-Collusion_Requirements_EN.md` section 7.2,
traceability `SCORE-03`, `SCORE-06`, `SCORE-07`.

## Final Submission Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Processing
  Processing --> Accepted
  Processing --> Rejected
  Accepted --> Accepted: repeat identical submission
  Rejected --> Processing: corrected authorized retry
```

Stable requirements:

- final submission is idempotent;
- repeated identical requests resolve to the existing result;
- a retry with stale or conflicting state must not create a duplicate;
- a client that does not receive a response must reconcile with authoritative
  server state.

The server response is the only authority for accepting completion.
Traceability: `SCORE-07`, `SYNC-03`, `SYNC-04`.

## Correction Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Proposed
  Proposed --> Rejected: invalid role, value, or reason
  Proposed --> Recorded: Administrator confirmation
  Recorded --> Effective
  Effective --> Recorded: subsequent approved correction
```

A correction must be an explicit domain operation. It must:

- require Administrator authorization;
- require a mandatory reason;
- require a valid approved score;
- reference original submission context;
- preserve previous value;
- record actor and timestamp;
- update the effective result without altering history.

Secretary and Judge corrections are not allowed in the baseline. D-04 confirms
whether exceptions are ever permitted. D-05 controls Secretary access to
correction history.

References: `PRD_EN.md` sections 9.1-9.4,
`Security_and_Anti-Collusion_Requirements_EN.md` section 8,
traceability `CORR-01` through `CORR-04`.

## Score Status Read Model

Each judge/team status is derived from the ScoringForm lifecycle:

```text
No server draft                  -> Not Started
Server draft, In Progress        -> In Progress
Server accepted final submission -> Completed
Locally pending unsynchronized   -> must remain Pending Sync locally
```

The Secretary status read model must not infer Completed or In Progress from
client-only state.

References: `PRD_EN.md` sections 10.2 and 11.3,
traceability `SYNC-02`, `SYNC-03`.
