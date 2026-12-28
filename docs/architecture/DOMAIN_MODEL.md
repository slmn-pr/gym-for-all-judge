# Initial Domain Model

## Purpose

This document defines the initial conceptual domain model for the GYM for Life
Competition Judging System. It is a design artifact only. It does not define
Prisma models, database migrations, or implementation behavior.

The source documents are authoritative:

- `../PRD_EN.md`
- `../Security_and_Anti-Collusion_Requirements_EN.md`
- `../Requirements_Traceability_Matrix_EN.md`

Requirements that are unresolved are identified in
[DOMAIN_DECISION_MAPPING.md](DOMAIN_DECISION_MAPPING.md) rather than resolved
by invention.

## Stable Requirements Modeled Now

The following concepts are sufficiently stable:

- three application roles;
- individually assigned user accounts and server-managed sessions;
- competitions and teams;
- official team performance order;
- an eight-judge participation model;
- judge/team/competition scoring forms;
- draft and completed form states;
- immutable completed judge submissions;
- server-side draft and final-submission validation;
- Administrator-only corrections;
- correction history and effective values;
- protected audit events;
- real-time status visibility to authorized roles;
- XLSX export information;
- central server-authoritative data.

## Core Entities

### User

**Responsibility:** represent a person or system actor with one assigned role.

Recommended attributes:

- immutable actor identifier;
- display name;
- judge number, where applicable;
- role;
- account active status;
- authentication credential reference, with no plaintext credential domain value.

**Notes:** The password and session secrets are infrastructure/security
concerns. The domain should depend on an authentication identity abstraction,
not on framework or database credentials.

The dedicated judge-account and role requirements are in
`PRD_EN.md` sections 4.1-4.4 and `Security_and_Anti-Collusion_Requirements_EN.md`
sections 3-4. Traceability: `AUTH-01`, `AUTHZ-01`.

### Role

**Responsibility:** express the stable permission roles.

The baseline roles are:

- Judge;
- Competition Secretary;
- Administrator.

Role is a value concept, not a separate aggregate. Permission enforcement
belongs to authorized application services and policy objects in the API,
with authorization data represented by domain-neutral contracts.

### JudgeAssignment

**Responsibility:** associate a judge account with a competition and an
optional judge position.

Recommended attributes:

- competition;
- judge user;
- judge number;
- assignment active status.

A competition is limited by product requirements to working with eight judges.
The exact enforceability of a fixed maximum should remain a database/service
constraint that can be reviewed with the approved competition model. See
`PRD_EN.md` section 5.1 and `Security_and_Anti-Collusion_Requirements_EN.md`
section 4.1. Traceability: `AUTH-01`.

### Session

**Responsibility:** represent a revocable server-side authenticated session.

Recommended attributes:

- session identifier;
- user;
- created time;
- last activity time;
- idle and absolute lifetime reference values;
- status: Active, Expired, Logged Out, Replaced, or Revoked;
- invalidation time and reason.

Idle timeout and absolute lifetime values are unresolved by D-07. The session
model should use configurable policy values, not hard-coded durations.

See `Security_and_Anti-Collusion_Requirements_EN.md` sections 5.1-5.4,
`PRD_EN.md` section 14, and traceability `AUTH-02` through `AUTH-04`.

### Competition

**Responsibility:** define a judging competition and its administrative
configuration.

Required baseline attributes:

- competition name;
- competition date;
- venue;
- competition or festival type;
- participating teams;
- assigned judges.

The Administrator is responsible for creation and maintenance.
See `PRD_EN.md` sections 4.1 and 5.1 and traceability `COMP-01`.

### Team

**Responsibility:** represent a participating team in a competition.

Required baseline attributes:

- team name;
- team number;
- coach name;
- performance theme;
- official performance order.

Team number and performance order must support consistent display and export.
Changing team order after judging starts is an authorized Administrator
operation and must be audited.

See `PRD_EN.md` sections 5.2-5.3 and 9.1, and traceability `TEAM-01`,
`TEAM-02`, `TEAM-03`.

### ScoringConfiguration

**Responsibility:** describe the approved structure of a competition's
scoring form.

Recommended structure:

- competition or system configuration reference;
- scoring sections;
- subcriteria;
- approved permitted score values;
- total-calculation reference;
- configuration status.

The exact 24-criterion distribution is unresolved D-01. The formula and
precision are unresolved D-02. The model must therefore represent sections
and criteria as first-class configurable concepts while using the approved
scale in `PRD_EN.md` section 6.2.

At minimum, each of the four stable section concepts should exist:

- Entertainment;
- Technique, Quality, and Safety;
- Innovation, Originality, and Variety;
- Overall Impression.

The 24-criterion distribution is not complete in the source documents.
Traceability: `SCORE-01`, `SCORE-02`, `SCORE-09`.

### ScoringSection

**Responsibility:** group subcriteria into one scoring area.

Recommended attributes:

- section identifier;
- stable display name;
- display order;
- active status.

Weighting, if approved later, belongs to configuration rather than being
silently embedded in the initial implementation.

### ScoringCriterion

**Responsibility:** identify one subcriterion requiring exactly one permitted
score.

Recommended attributes:

- criterion identifier;
- section;
- display name;
- display order;
- required status;
- permitted value reference or scale;
- active status.

No final criterion names or distribution should be inferred before D-01.

### ScoringForm

**Responsibility:** own the judge/team/competition draft and final submission
workflow.

Recommended attributes:

- stable form identifier;
- competition;
- team;
- judge assignment;
- lifecycle state;
- revision;
- draft or final response values;
- final submission identifier, time, and confirmation state.

A final submission must also retain an immutable scoring snapshot. The snapshot
is owned by `FinalSubmission` and contains the configuration version and one
submitted value for each required criterion. It protects the original result
from later configuration edits. This is a technical design recommendation
derived from the approved immutability and traceability requirements.

This is the key aggregate for score integrity. It must be uniquely identified
for a judge, team, and competition and ensure that draft updates and final
submission operations do not bypass server rules.

See `PRD_EN.md` sections 7-8 and `Security_and_Anti-Collusion_Requirements_EN.md`
sections 7-8. Traceability: `SCORE-03` through `SCORE-08`.

### DraftSubmission

**Responsibility:** represent server-acknowledged draft state and its revision.

It may be modeled as state and revision data inside `ScoringForm`, or as a
separate persisted entity only if operational history is approved. It should
not become a separate completed result.

Recommended attributes:

- form reference;
- criterion values;
- saved/acknowledged revision;
- save status;
- last server acknowledgement time.

The draft state is distinct from completion. Unconfirmed local data is a
client synchronization concern and must not be represented as a server
submission. See `PRD_EN.md` sections 7.1-7.4 and 11.3.
Traceability: `SCORE-04`, `SCORE-05`, `SYNC-02`.

### FinalSubmission

**Responsibility:** preserve the accepted final snapshot for a completed
scoring form.

Recommended attributes:

- stable final submission identifier;
- form reference;
- snapshot of criterion values;
- submission time;
- effective total reference or calculation result;
- idempotency key/reference;
- immutable status.

Each accepted `FinalSubmission` owns immutable criterion snapshots and a
configuration version reference. A criterion snapshot stores the criterion and
section references, display order, required status, permitted-value reference,
and submitted value as they existed when the form was accepted.

The original submission must remain traceable. The approved formula and
rounding behavior are unresolved D-02. The domain may represent a
calculated-result reference without implementing the formula.

See `PRD_EN.md` section 7.3 and `Security_and_Anti-Collusion_Requirements_EN.md`
section 7.2. Traceability: `SCORE-06`, `SCORE-07`, `CORR-03`.

### ScoreCorrection

**Responsibility:** record an immutable Administrator-authorized correction
to an original or effective score field.

Required attributes:

- correction identifier;
- competition;
- team;
- judge;
- form and final submission;
- criterion or field;
- previous value;
- new value;
- mandatory reason;
- Administrator actor;
- correction timestamp.

Accepted corrections are ordered by a server-assigned correction sequence within
the final submission. A correction also records the latest effective value before
it was applied, the new effective value, a server effective-result version, and
correlation/request identity. The original snapshot and previous corrections are
never rewritten.

A correction must create an immutable history record; it must not silently
overwrite the original submission.

See `PRD_EN.md` sections 9.1-9.4 and `Security_and_Anti-Collusion_Requirements_EN.md`
section 8. Traceability: `CORR-01` through `CORR-04`.

### EffectiveResult

**Responsibility:** provide the latest effective value for a criterion or
submitted total without losing history.

This is a derived projection of `FinalSubmission` and `ScoreCorrection`, not
necessarily a separate database entity. It must be recalculated or composed
for Secretary views and exports.

See `PRD_EN.md` section 9.4 and `Security_and_Anti-Collusion_Requirements_EN.md`
section 8.3. Traceability: `CORR-04`, `EXP-03`.

### AuditEvent

**Responsibility:** preserve traceable evidence of sensitive and
business-critical operations.

Required applicable fields:

- event identifier;
- actor;
- event type;
- timestamp;
- competition;
- team;
- target record;
- previous and new values;
- correction reason;
- outcome;
- correlation or request identifier.

The audit is append-only from normal application operations. Ordinary users
must not edit or delete events. Retention and archival are unresolved D-09.

See `Security_and_Anti-Collusion_Requirements_EN.md` sections 9.1-9.3 and
traceability `SEC-01` through `SEC-03`.

### ExportRequest

**Responsibility:** represent the operation and scope of an XLSX export.

Recommended attributes:

- export identifier;
- requesting actor;
- competition;
- optional team or judge scope;
- export type;
- request timestamp;
- outcome and potentially a secure export artifact reference.

It may not require a permanent entity. An audit event is sufficient for
recording practical export traceability. Export output is a read model.

See `PRD_EN.md` section 12 and traceability `EXP-01` through `EXP-03`.

## Relationships and Cardinalities

```mermaid
erDiagram
  USER ||--o{ JUDGE_ASSIGNMENT : "has"
  USER ||--o{ SESSION : "owns"
  COMPETITION ||--o{ JUDGE_ASSIGNMENT : "assigns"
  COMPETITION ||--o{ TEAM : "includes"
  COMPETITION ||--o{ SCORING_CONFIGURATION : "uses"
  SCORING_CONFIGURATION ||--o{ SCORING_SECTION : "contains"
  SCORING_SECTION ||--o{ SCORING_CRITERION : "contains"
  JUDGE_ASSIGNMENT ||--o{ SCORING_FORM : "creates"
  COMPETITION ||--o{ SCORING_FORM : "contains"
  TEAM ||--o{ SCORING_FORM : "receives"
  SCORING_FORM ||--o| FINAL_SUBMISSION : "may have"
  SCORING_FORM ||--o{ DRAFT_SUBMISSION : "has revisions"
  FINAL_SUBMISSION ||--o{ SCORE_CORRECTION : "can receive"
  SCORE_CORRECTION }o--|| USER : "recorded by"
  AUDIT_EVENT }o--o| USER : "caused by"
  COMPETITION ||--o{ EXPORT_REQUEST : "can be exported"
```

The diagram intentionally does not indicate foreign-key implementation details.

### Cardinality Notes

- User to JudgeAssignment: one to many, because an account may be assigned
  across competitions.
- Competition to Team: one to many.
- Competition to JudgeAssignment: one to many.
- ScoringForm: exactly one judge, one team, and one competition per stable
  form identity.
- ScoringForm to FinalSubmission: optional then at most one in the baseline.
- ScoringForm to DraftSubmission: one or many revisions if revisions are
  persisted; draft state may instead be held as current form data.
- FinalSubmission to ScoreCorrection: one to many, ordered by timestamp.
- AuditEvent: independent append-only evidence; entities may be referenced
  rather than owning audit data.

## Data Ownership and Integrity

### Competition and Team Integrity

- Only the Administrator may create or modify competition and team records.
- Team order must match the approved official draw.
- Team order changes require authorization and audit evidence.
- The exact team-order enforcement policy remains unresolved D-03.

### Scoring Form Integrity

- A form identity must be unique across judge, competition, and team.
- A draft update must belong to the authenticated judge and active form.
- The server must validate state, role, session, criterion mapping, and values.
- Exactly one permitted value is required for each required criterion before
  final submission.
- A final submission must be idempotent.
- A stale or concurrent draft update must be detected and not overwrite a
  newer server revision.
- A Completed form is immutable to judges.

These constraints derive from `PRD_EN.md` sections 7-8,
`Security_and_Anti-Collusion_Requirements_EN.md` sections 7-8, and traceability
`SCORE-03` through `SCORE-08`.

### Correction Integrity

- Corrections require Administrator authorization.
- The reason is mandatory.
- Previous and new values, actor, and timestamp are mandatory.
- The original submission is immutable and remains traceable.
- Corrections create a new history record instead of silent replacement.
- Secretary views and exports use the latest effective value.

### Audit Integrity

- Audit events are server-generated.
- Normal application functions do not permit edit or deletion.
- Security-sensitive credential values must not be stored in audit payloads.
- Audit access has controlled permission and should itself be traceable.

### Retention and Recovery Integrity

- Audit retention, competition retention, backup schedule, RTO, RPO, and
  pending-submission recovery remain policy decisions.
- The domain should separate policy configuration from domain invariants.

## Not Modeled as Separate Database Tables

The following concepts may be projections or application services:

- EffectiveResult;
- export output and export scope;
- role permission matrix;
- scoring formula and section weighting;
- team status summary;
- judge progress summary;
- real-time update transport.

This avoids prematurely treating derived views as business entities.
