# Product Requirements Document (PRD)

## Integrated GYM for Life Competition Judging System

**Version:** 1.1\
**Document status:** Revised baseline for review and approval\
**Product type:** Web application\
**UI language:** Persian\
**Primary roles:** Judges, Competition Secretary, System Administrator\
**Related document:**
`GYM_for_Life_Security_and_Anti-Collusion_Requirements_EN.md`

------------------------------------------------------------------------

## 1. Project Overview

The purpose of this project is to develop a web-based system to digitize
the judging process for GYM for Life competitions.

The system will replace paper judging sheets, facilitate independent
scoring by judges, reduce recording and calculation errors, protect
scores against unauthorized changes, and make results available to the
Competition Secretary in a timely and reliable manner.

The system must support simultaneous use by eight judges. Competition
data and judging results must be stored centrally and made available to
authorized users through role-specific panels.

## 2. Product Goals

The system must:

1.  Enable eight judges to score independently.
2.  Ensure each judge uses an individually assigned account.
3.  Reduce manual score-recording and calculation errors.
4.  Prevent judges from viewing other judges' scores and totals.
5.  Lock a form after successful final submission.
6.  Provide the Secretary with timely visibility into judging progress
    and submitted results.
7.  Allow only the Administrator to correct submitted scores, with a
    complete correction history.
8.  Provide reliable exports of competition data and results.
9.  Preserve data integrity during network interruptions and request
    retries.
10. Support the competition workflow across common desktop and mobile
    devices.

## 3. Project Scope

### 3.1 In Scope

-   Competition information management.
-   Team information management, including coach and performance theme.
-   Recording and maintaining the team performance order based on the
    official draw.
-   Management of eight judge accounts.
-   Role-based access for Judge, Secretary, and Administrator.
-   Digital scoring forms.
-   Draft saving and form completion tracking.
-   Final submission and server-side score locking.
-   Judge score calculation.
-   Secretary panel for progress and submitted results.
-   Administrator monitoring and score correction.
-   Audit history for sensitive operations.
-   Excel export in XLSX format.
-   Responsive support for common devices and operating systems.
-   Network status and submission-state feedback.

### 3.2 Out of Scope

-   Conducting the competition draw.
-   Determining team performance order using an algorithm.
-   Participant registration.
-   Overall competition planning and scheduling.
-   Automated detection or adjudication of collusion outside the
    application.

**Draw responsibility:** The Gymnastics Committee conducts the draw.
After the final team information and order are determined, the
Administrator enters them into the system.

## 4. User Roles and Permissions

### 4.1 Administrator

The Administrator manages and supervises the system.

**Permissions:**

-   Create and manage competitions.
-   Enter and edit competition information.
-   Create, edit, activate, and deactivate team records.
-   Record coach names and performance themes.
-   Set and update team performance order according to the official
    draw.
-   Create, manage, activate, and deactivate judge accounts.
-   View judge activity and active-session status.
-   View all submitted scoring details and results.
-   Correct submitted scores with a mandatory reason.
-   Review score correction history and audit logs.
-   Export competition data and results to Excel.
-   Manage system settings and basic information.

**Restrictions and controls:**

-   Every score correction must be recorded with the previous value, new
    value, reason, Administrator identity, and timestamp.
-   The Administrator must not silently overwrite historical
    submissions.
-   Administrative actions must be authorized and logged on the server.

### 4.2 Judge

The system has eight individually assigned judge accounts.

**Permissions:**

-   Sign in using a dedicated account.
-   View the list of competition teams.
-   View teams in the configured draw order.
-   View team information and performance themes.
-   Open a scoring form for a team.
-   Enter and update scores while the form is in progress.
-   Save draft progress.
-   View the completion status of their own forms.
-   Finalize a completed scoring form.

**Restrictions:**

-   Cannot access another judge's scores or confidential information.
-   Cannot view their own total score during judging.
-   Cannot view aggregate or final competition results during judging.
-   Cannot access the administration panel.
-   Cannot modify a form after successful final submission.
-   Cannot correct a submitted score.
-   Cannot bypass restrictions by manipulating client-side state or
    sending direct API requests.
-   May have only one active authenticated session at a time.

### 4.3 Competition Secretary

The Secretary receives and monitors judging progress and results.

**Permissions:**

-   View the list of teams.
-   View judging completion status for each team across all eight
    judges.
-   View submitted criterion scores and judge totals.
-   View incomplete and in-progress judging forms.
-   View current effective results after authorized corrections.
-   Export competition results to Excel.

**Restrictions:**

-   Cannot create or modify scores.
-   Cannot finalize a judge's form.
-   Cannot correct a submitted score.
-   Cannot manage judge accounts or system security settings.

### 4.4 Permission Matrix

  Capability                                        Judge       Secretary   Administrator
  --------------------------------------- --------------- --------------- ---------------
  View competition and team information               Yes             Yes             Yes
  Create/edit competitions and teams                   No              No             Yes
  View own form status                                Yes              No             Yes
  Save/update own draft                               Yes              No              No
  Finalize own form                                   Yes              No              No
  View submitted criterion scores           No by default             Yes             Yes
  View other judges' scores                            No             Yes             Yes
  View judge totals                                    No             Yes             Yes
  View aggregate results                               No             Yes             Yes
  Correct submitted scores                             No              No             Yes
  Manage judge accounts                                No              No             Yes
  View audit logs                                      No   No by default             Yes
  View active judge sessions                           No   No by default             Yes
  Export results                                       No             Yes             Yes

The server must enforce this matrix for every relevant API operation.
Hiding a control in the frontend is not sufficient.

## 5. Competition and Team Data

### 5.1 Competition Information

The Administrator must be able to enter:

-   Competition name.
-   Competition date.
-   Venue.
-   Competition or festival type.
-   Assigned judges.
-   Participating teams.

### 5.2 Team Information

Each team record must contain:

-   Team name.
-   Team number.
-   Coach's name.
-   Performance theme.
-   Team performance order.

The team order must match the official draw conducted by the Gymnastics
Committee.

Team information must be available automatically in the judging forms of
all eight judges.

### 5.3 Team Order Policy

The application must display teams in the configured draw order.

**Decision requiring approval:** Whether judges must complete teams
strictly in draw order or may select any team from the displayed list.
Until approved, the product must not imply that out-of-order judging is
either permitted or prohibited.

Changing the team order after judging has started must be an authorized
Administrator operation and must be recorded in the audit history.

## 6. Scoring Form

### 6.1 Scoring Sections

The scoring form contains four main sections:

1.  Entertainment.
2.  Technique, Quality, and Safety.
3.  Innovation, Originality, and Variety.
4.  Overall Impression.

Each section contains subcriteria.

The current scoring sheet contains 24 criteria. The exact distribution
of these criteria among the four sections must be approved by the
Technical Judging Official before the scoring form is finalized for
production.

### 6.2 Permitted Scores

For each subcriterion, the judge must select exactly one value from the
approved scale:

-   0
-   0.2
-   0.4
-   0.6
-   0.8
-   1

The server must validate the selected value against the approved scale.

### 6.3 Scoring Rules

-   Exactly one score is required for each subcriterion.
-   All required subcriteria must have a valid score before final
    submission.
-   The judge must be able to identify which criteria are incomplete.
-   The judge must not see their total score during judging.
-   The system calculates the judge's total score.
-   The calculation must use the officially approved scoring formula.

**Decision requiring approval:** Whether the judge's total is the simple
sum of all subcriteria or uses section-level weighting. No formula must
be assumed in production until formally approved.

## 7. Scoring Lifecycle and Form States

The system must distinguish between draft progress and a final submitted
result.

### 7.1 Form States

  -------------------------------------------------------------------------
  State           Meaning              Judge may edit?    Secretary sees as
                                                                 completed?
  --------------- --------------- -------------------- --------------------
  Not Started     No scoring        Yes, after opening                   No
                  draft has been                       
                  created                              

  In Progress     A draft exists                   Yes                   No
                  but has not                          
                  been finalized                       

  Completed       Final                             No                  Yes
                  submission was                       
                  accepted by the                      
                  server                               
  -------------------------------------------------------------------------

A locally pending or unsynchronized draft must not be represented as a
server-confirmed completion.

### 7.2 Draft Saving

-   When a judge selects or changes a criterion score, the application
    must save the draft to the server when connectivity is available.
-   The interface must distinguish a locally selected value from a value
    confirmed as saved by the server.
-   A judge may update their draft while the form remains In Progress.
-   Draft updates must be associated with the authenticated judge,
    competition, team, and form.
-   The server must reject draft updates from an invalid session or
    unauthorized user.
-   The application must provide clear save status and error feedback.

### 7.3 Final Submission

Final submission is a separate action from draft saving.

Before submission:

-   All required criteria must have valid scores.
-   The application must show a clear review or confirmation step.
-   The server must validate the form and the judge's authorization.

After the server accepts the final submission:

-   The form state becomes Completed.
-   The server locks the form against further judge edits.
-   The judge cannot change any score in that form.
-   The judge's total is calculated using the approved formula.
-   The submitted result becomes available to the Secretary.
-   The submission timestamp is recorded.
-   The judge receives an explicit success confirmation.

A click on the submit button alone must never be treated as proof of
successful submission.

### 7.4 Duplicate Submission and Concurrency

-   Each judge/team/competition form must have a stable unique identity.
-   Final submission must be idempotent.
-   Repeating the same request must not create a duplicate result.
-   Stale draft updates must not overwrite newer saved data.
-   The server must reject attempts to update a Completed form through
    draft or scoring endpoints.

## 8. Judge Workflow

Each judge works independently and at their own pace, subject to the
approved team-order policy.

1.  The judge signs in using their dedicated account.
2.  The system validates the judge's active session.
3.  The judge views the team list in the configured draw order.
4.  The judge selects an available team, subject to the approved order
    policy.
5.  The system displays the team's information and performance theme.
6.  The scoring form opens.
7.  The judge scores the subcriteria.
8.  The system saves draft progress and displays the save status.
9.  The judge completes all required criteria.
10. The judge reviews and finalizes the form.
11. The server validates and accepts the final submission.
12. The system locks the form and calculates the judge's total.
13. The result and completion status become available to the Secretary.
14. The judge may proceed to another team.

The completion of a team's form by one judge must not depend on the
completion of that team by other judges.

## 9. Score Correction Management

### 9.1 Authorization

Only the Administrator may correct a submitted score. The Secretary is
read-only and cannot directly modify scores.

### 9.2 Correction Workflow

The Administrator must be able to:

1.  Select the competition.
2.  Select the team.
3.  Select the judge.
4.  Select the criterion or score field to correct.
5.  View the current effective value and original submission context.
6.  Enter the new valid value.
7.  Enter a mandatory correction reason.
8.  Confirm the correction.

### 9.3 Correction Record

The system must record:

-   Competition, team, and judge.
-   Criterion or field corrected.
-   Previous value.
-   New value.
-   Correction reason.
-   Administrator identity.
-   Correction timestamp.

The original submission and previous correction records must remain
traceable.

### 9.4 Result Propagation

-   The current effective result must reflect the latest authorized
    correction.
-   Secretary views must show the current effective result.
-   Excel exports must use the current effective result.
-   The Administrator must be able to review the correction history.
-   The system must not erase the original score or historical
    correction records.

## 10. Secretary Panel and Results

The Secretary panel must receive result and status updates from the
central system without manual file transfer.

Whenever a judge successfully finalizes a team's form, the result must
become available to the Secretary.

### 10.1 Submitted Information

For each completed form, the Secretary must be able to view:

-   Judge's name.
-   Judge's number.
-   Team name and number.
-   Score for each subcriterion.
-   Judge's total score.
-   Final submission timestamp.
-   Form completion status.
-   Current effective values after authorized corrections.

### 10.2 Judging Status

The system must show the status of each judge for each team:

-   Not Started.
-   In Progress.
-   Completed.

The Secretary must be able to view the status of all eight judges for
each team.

Completion by one judge must not depend on completion by any other
judge.

### 10.3 Data Visibility

The Secretary may view submitted results and totals but cannot modify
them. The Secretary's access to correction history and security logs is
not included in the baseline permission model.

## 11. System Communication and Synchronization

### 11.1 Central Architecture

The system must use a central application backend and shared database.

The three main panels communicate through the central system:

-   Judge panel.
-   Secretary panel.
-   Administration panel.

Authorized users must access centrally stored information without manual
uploads or transfers between panels.

### 11.2 Real-time Updates

WebSocket, Server-Sent Events, polling, or an equivalent technology may
be used to update judging statuses and results.

The selected transport mechanism must not replace server-side
authorization or data validation.

### 11.3 Network Disconnection

The application must:

-   Clearly show connection status.
-   Distinguish server-confirmed saved drafts from unsynchronized local
    changes.
-   Never display an unconfirmed final submission as Completed.
-   Require an authoritative server response before confirming final
    submission.
-   Check the server's current form state after reconnection.
-   Retry requests safely using idempotency controls.
-   Prevent duplicate submissions.
-   Display an actionable error or recovery state when synchronization
    fails.

**Baseline behavior:** Final submission requires an active connection
and successful server confirmation. Draft recovery during a network
interruption must be supported, but locally pending data must not be
treated as a confirmed server save or final result.

The detailed local draft persistence mechanism and
device/account-switching behavior must be specified in the technical
design and security review.

## 12. Excel Export

The system must generate XLSX files.

### 12.1 Sheet 1: Final Results

At minimum:

-   Team number.
-   Team name.
-   Coach's name.
-   Performance theme.
-   Total scores of Judges 1 through 8.
-   Judging completion status for each judge.

### 12.2 Sheet 2: Scoring Details

At minimum:

-   Team name and number.
-   Judge's name and number.
-   The four scoring sections.
-   All approved subcriteria.
-   Recorded score for each subcriterion.
-   Judge's total score.
-   Current effective score after authorized corrections.

### 12.3 Sheet 3: Judges' Status

At minimum:

-   Judge's name.
-   Judge's number.
-   Number of teams evaluated.
-   Number of completed forms.
-   Number of remaining forms.

### 12.4 Export Capabilities

-   Export the entire competition.
-   Export a specific team.
-   Export by judge.
-   Preserve official team performance order.
-   Display totals with appropriate decimal precision.
-   Use current effective results after authorized corrections.
-   Restrict export access to the Secretary and Administrator.
-   Ensure that exported information is consistent with the authorized
    user's access level.

## 13. Security and Data Integrity Requirements

The product must comply with the companion Security and Anti-Collusion
Requirements document.

At minimum:

-   Each judge must have a dedicated account.
-   Each judge may have only one active session.
-   Access must be role-based and enforced server-side.
-   Judges must not access one another's scores.
-   Judges must not see their total or aggregate results while judging.
-   Draft and final submission states must be distinct.
-   Finalized forms must be locked server-side.
-   Duplicate final submissions must be prevented.
-   Only the Administrator may correct submitted scores.
-   Corrections must preserve the previous value and record a mandatory
    reason, actor, and timestamp.
-   Sensitive activities must be recorded in protected audit logs.
-   Authentication and communication must be secured.
-   Backup and recovery procedures must be documented and tested.

## 14. Technical and User Experience Requirements

-   The product must be a web application.
-   The interface must be responsive.
-   The application must support current, commonly used versions of
    Android, iOS, Windows, macOS, and Linux browsers.
-   The user interface must be in Persian and support right-to-left
    (RTL) layout.
-   The scoring process must be simple and avoid unnecessary steps.
-   Score selection must be easy by touch and mouse/trackpad.
-   The interface must provide clear save confirmation.
-   The interface must distinguish Draft Saved, Pending Sync, Submission
    Processing, Submission Failed, and Completed states where
    applicable.
-   Team and judge information must be populated automatically.
-   Session expiration or replacement must be communicated clearly.
-   Error messages must explain the next safe action without exposing
    sensitive system details.
-   The interface must not display a judge's total score or another
    judge's scores.

## 15. Product Acceptance Criteria

The product is ready for operational acceptance when the following tests
pass:

### Competition Setup

1.  The Administrator can create and edit a competition.
2.  The Administrator can enter team information.
3.  The Administrator can enter and update the official team performance
    order.
4.  Team information is displayed consistently in judge forms.

### Authentication and Access

5.  Eight judges can sign in using individually assigned accounts.
6.  A judge signing in on a second device invalidates the previous
    session.
7.  An invalidated session cannot perform authenticated operations.
8.  Judges cannot retrieve other judges' scores through the UI or direct
    API requests.
9.  Judges cannot view their own total or aggregate results during
    judging.
10. The Secretary can view authorized submitted results but cannot
    modify scores.
11. Only the Administrator can perform score corrections.

### Scoring

12. A judge can select exactly one permitted score for every required
    subcriterion.
13. A judge can save and update a draft while the form is In Progress.
14. The system does not treat an unconfirmed draft as a completed
    result.
15. A form cannot be finalized while required criteria are missing or
    invalid.
16. A successfully submitted form becomes Completed and is locked
    server-side.
17. A judge cannot modify a Completed form through the UI or direct API
    requests.
18. Repeated final-submission requests do not create duplicate results.
19. The system calculates totals using the approved scoring formula.
20. The total remains hidden from the judge during judging.

### Corrections and Auditability

21. An Administrator can correct a submitted score with a mandatory
    reason.
22. Each correction records the previous value, new value, reason,
    actor, and timestamp.
23. Original submissions and correction history remain traceable.
24. Secretary views and Excel exports reflect the current effective
    result.
25. The Administrator can review relevant audit and correction records.

### Synchronization and Export

26. The Secretary can see each judge's status for each team.
27. A judge's completion does not depend on other judges.
28. Network interruption does not cause an unconfirmed result to appear
    as Completed.
29. Reconnection and request retries do not create duplicate
    submissions.
30. The system can generate valid XLSX exports with the required sheets
    and fields.
31. Exported results preserve the official team order and reflect
    authorized corrections.

### Recovery and Compatibility

32. The application displays correctly on supported device classes and
    browsers.
33. Backup and recovery procedures pass the approved operational tests.
34. The application provides clear feedback for save, submission,
    session, and synchronization failures.

## 16. Decisions Requiring Formal Approval

The following decisions remain open and must be resolved by the
appropriate competition authority or product owner before the affected
functionality is finalized.

  --------------------------------------------------------------------------
  ID                Decision          Current baseline /   Impact
                                      required approval    
  ----------------- ----------------- -------------------- -----------------
  D-01              Distribution of   Technical Judging    Scoring UI, data
                    24 criteria       Official must        model
                                      approve the exact    
                                      criteria and section 
                                      mapping              

  D-02              Scoring formula   Approve simple sum   Calculation,
                                      or section weighting exports
                                      and                  
                                      rounding/precision   
                                      rules                

  D-03              Team order        Approve strict       Judge workflow
                    enforcement       sequential judging   
                                      or free selection    
                                      from the ordered     
                                      list                 

  D-04              Correction policy Baseline:            Permissions,
                                      Administrator only;  audit
                                      approve any          
                                      exception formally   

  D-05              Secretary access  Baseline: current    Secretary UI,
                    to correction     effective results    permissions
                    history           only; no             
                                      correction-history   
                                      access               

  D-06              Competition       Define number of     Data model,
                    retention         editions and         operations
                                      retention/archive    
                                      policy               

  D-07              Session timeout   Approve idle timeout Authentication
                                      and absolute         
                                      lifetime             

  D-08              Failed-login      Approve threshold,   Authentication
                    policy            lockout duration,    
                                      and recovery         

  D-09              Audit-log         Approve retention    Operations,
                    retention         and archival         compliance
                                      duration             

  D-10              Backup and        Approve schedule,    Infrastructure
                    recovery          RTO, RPO, and        
                                      recovery ownership   

  D-11              Offline draft     Approve local        UX, security,
                    behavior          persistence,         synchronization
                                      protection, and      
                                      account-switching    
                                      rules                
  --------------------------------------------------------------------------

The baseline decisions stated in this document should be used for design
unless an authorized stakeholder approves a change. Open decisions must
not be silently filled in by implementation assumptions.

## 17. Product Success Definition

The project is successful when paper-based score recording is no longer
required for the supported judging workflow, recording and calculation
errors are reduced, unauthorized access and score changes are prevented,
and the Competition Secretary can receive accurate judging progress and
results efficiently.

**Product design principle:** The judge should focus on evaluating the
team's performance. The system is responsible for accurately recording,
calculating, protecting, and transferring the information.
