# Requirements Traceability Matrix (RTM)

## GYM for Life Competition Judging System

**Version:** 1.0\
**Status:** Working baseline\
**Purpose:** Trace product and security requirements to implementation
areas and acceptance tests.

This matrix is a companion to:

-   `GYM_for_Life_Judging_System_PRD_EN.md`
-   `GYM_for_Life_Security_and_Anti-Collusion_Requirements_EN.md`

## 1. Traceability Matrix

  ------------------------------------------------------------------------------------------------------------------
  ID          Requirement          Source      Design / implementation  Acceptance evidence              Priority
                                               area                                                      
  ----------- -------------------- ----------- ------------------------ -------------------------------- -----------
  AUTH-01     Each judge has an    PRD 4.2;    User model, account      Verify eight distinct judge      P0
              individually         Security    administration,          accounts and actor attribution   
              assigned account     4.1         authentication                                            

  AUTH-02     One active session   Security    Session service,         Login on device B invalidates    P0
              per judge            5.1; PRD 15 authentication           device A                         
                                               middleware                                                

  AUTH-03     Session validity is  Security    API middleware, session  Rejected request from revoked    P0
              checked server-side  5.2         store                    session                          

  AUTH-04     Logout and           Security    Session service          Reuse of logged-out/expired      P1
              expiration           5.3                                  session is rejected              
              invalidate server                                                                          
              session                                                                                    

  AUTH-05     Failed sign-ins are  Security    Authentication, security Repeated failures trigger        P1
              logged and           4.3         events                   configured control and logs      
              rate-limited                                                                               

  AUTHZ-01    Role permissions are PRD 4.4;    Authorization policies,  Direct unauthorized API requests P0
              enforced server-side Security 3  API services             are rejected                     

  AUTHZ-02    Judges cannot view   PRD 4.2;    Query scoping, API       Judge A cannot retrieve Judge    P0
              other judges' scores Security 6  response filtering       B's score                        

  AUTHZ-03    Judges cannot view   PRD 4.2;    Judge UI, API response   No totals in UI, payload, or     P0
              totals or aggregate  Security 6  filtering                accessible endpoints             
              results                                                                                    

  AUTHZ-04    Secretary is         PRD 4.3;    Secretary permissions,   Secretary score mutation request P0
              read-only for scores Security    API policies             is rejected                      
                                   3.1                                                                   

  AUTHZ-05    Only Administrator   PRD 9;      Correction service,      Judge and Secretary correction   P0
              corrects submitted   Security 8  authorization            requests rejected                
              scores                                                                                     

  COMP-01     Administrator        PRD 5       Competition              Create/edit competition test     P1
              manages competition              administration, database                                  
              records                                                                                    

  TEAM-01     Team records contain PRD 5.2     Team model, admin forms  Required fields persist and      P1
              required fields                                           display correctly                

  TEAM-02     Team order matches   PRD 5.3     Team ordering, admin     Stored and displayed order       P0
              official draw                    workflow                 matches approved input           

  TEAM-03     Team-order changes   Security    Audit service, team      Before/after order event is      P1
              are audited          9.1         administration           recorded                         

  SCORE-01    Approved scoring     PRD 6.1     Scoring schema, form     Verify approved 24-criterion     P0
              sections and                     configuration            mapping                          
              criteria are                                                                               
              configurable/fixed                                                                         
              from approved                                                                              
              definition                                                                                 

  SCORE-02    Only approved score  PRD 6.2;    Validation, scoring API  Invalid value is rejected        P0
              values are accepted  Security                             server-side                      
                                   7.3                                                                   

  SCORE-03    All required         PRD 6.3;    Form validation          Incomplete submission is         P0
              criteria must be     Security                             rejected                         
              completed before     7.3                                                                   
              final submission                                                                           

  SCORE-04    Draft and Completed  PRD 7;      Form state machine,      Draft is not shown as completed  P0
              states are distinct  Security    database                                                  
                                   7.1                                                                   

  SCORE-05    Judge can update own PRD 7.2;    Draft API, ownership     Authorized draft update succeeds P0
              draft while In       Security    checks                                                    
              Progress             7.1                                                                   

  SCORE-06    Completed form is    PRD 7.3;    Finalization             UI and direct API update         P0
              immutable to judge   Security    transaction, API guards  attempts rejected                
                                   7.2                                                                   

  SCORE-07    Final submission is  PRD 7.4;    Submission API, unique   Repeated request creates one     P0
              idempotent           Security    constraints              result                           
                                   7.4                                                                   

  SCORE-08    Concurrent stale     PRD 7.4;    Versioning/concurrency   Stale update is rejected or      P1
              updates are detected Security    control                  safely reconciled                
                                   7.4                                                                   

  SCORE-09    Total calculation    PRD 6.3     Calculation service      Calculation tests against        P0
              follows approved                                          approved examples                
              formula                                                                                    

  CORR-01     Correction requires  PRD 9;      Admin correction UI/API  Correction without reason is     P0
              mandatory reason     Security                             rejected                         
                                   8.2                                                                   

  CORR-02     Correction stores    PRD 9;      Correction history,      Inspect correction record        P0
              old/new value,       Security    audit log                                                 
              actor, time, reason  8.2                                                                   

  CORR-03     Original submission  Security    Immutable                Reconstruct original and         P0
              remains traceable    8.3; PRD    history/versioning       corrected values                 
                                   9.3                                                                   

  CORR-04     Current effective    PRD 9.4     Result query, export     Corrected value appears in both  P0
              result is used in                service                  outputs                          
              Secretary and export                                                                       

  SEC-01      Sensitive events are Security 9  Audit event service      Verify event coverage for        P1
              audited                                                   defined actions                  

  SEC-02      Ordinary users       Security    Database permissions,    Mutation attempts are rejected   P1
              cannot edit/delete   9.3         API policy                                                
              audit logs                                                                                 

  SEC-03      Administrator can    Security    Admin audit interface    Authorized audit search and      P1
              review audit logs    9.3; PRD                             detail review                    
                                   4.1                                                                   

  SYNC-01     Central database is  PRD 11      Backend, database        Panels read consistent server    P0
              authoritative                                             state                            

  SYNC-02     Pending local data   PRD 11.3;   Client sync state, API   UI shows pending vs saved states P0
              is distinct from     Security 11 response handling        accurately                       
              server-confirmed                                                                           
              data                                                                                       

  SYNC-03     Final submission     PRD 7.3,    Submission flow          No Completed state without       P0
              requires server      11.3;                                server acceptance                
              confirmation         Security 11                                                           

  SYNC-04     Reconnect/retry does PRD 11.3;   Idempotency,             Retry test creates one final     P0
              not duplicate        Security    reconciliation           result                           
              submissions          7.4, 11                                                               

  SEC-04      Backup and recovery  PRD 13, 15; Infrastructure,          Recovery exercise meets approved P1
              are documented and   Security 10 operations               RTO/RPO                          
              tested                                                                                     

  EXP-01      XLSX contains three  PRD 12      Export service           Validate sheet names and         P1
              required sheets                                           required fields                  

  EXP-02      Export preserves     PRD 12.4    Export query and sorting Compare export order to official P1
              official team order                                       order                            

  EXP-03      Export uses current  PRD 12.4;   Export service           Corrected result matches         P0
              effective corrected  Security                             exported value                   
              scores               8.3                                                                   

  UX-01       Persian RTL          PRD 14      Design system, layout,   RTL review on supported devices  P1
              interface is                     localization                                              
              supported                                                                                  

  UX-02       Save and submission  PRD 14      Judge UI, status         UX test for                      P0
              states are clearly               components               saved/pending/failed/completed   
              communicated                                                                               

  UX-03       Session              PRD 14;     Authentication UI        Verify message and safe recovery P1
              expiry/replacement   Security                             path                             
              is clearly           5.3                                                                   
              communicated                                                                               
  ------------------------------------------------------------------------------------------------------------------

## 2. Open Decision Register

  -------------------------------------------------------------------------------------------
  Decision ID    Decision             Owner                  Required output Blocks
  -------------- -------------------- ---------------------- --------------- ----------------
  D-01           Exact mapping of 24  Technical Judging      Approved        Final scoring UI
                 criteria to four     Official               scoring-form    and schema
                 sections                                    specification   

  D-02           Sum or weighted      Competition authority  Approved        Calculation and
                 scoring formula;     / Technical Judging    calculation     export sign-off
                 precision and        Official               specification   
                 rounding                                                    

  D-03           Strict draw-order    Competition authority  Approved judge  Final Judge
                 enforcement or free  / Product Owner        workflow rule   workflow
                 team selection                                              

  D-04           Confirm              Product Owner /        Signed          Correction
                 Administrator-only   Competition authority  permission      workflow
                 correction policy                           decision        

  D-05           Confirm Secretary    Product Owner          Permission      Secretary panel
                 access to correction                        decision        
                 history                                                     

  D-06           Competition edition  Product Owner /        Retention       Data lifecycle
                 retention and        Administrator          policy          design
                 archival                                                    

  D-07           Session idle and     Security/Technical     Approved        Production
                 absolute timeout     Owner                  durations       authentication
                                                                             config

  D-08           Failed-login         Security/Technical     Approved policy Production
                 threshold and        Owner                                  authentication
                 lockout duration                                            config

  D-09           Audit-log retention  Product Owner /        Retention       Production
                 and archive          Security Owner         policy          operations

  D-10           Backup frequency,    Technical/Operations   Recovery policy Production
                 RTO, and RPO         Owner                                  readiness

  D-11           Offline draft        Product Owner /        Approved        Final offline UX
                 persistence and      Security/Technical     offline         and storage
                 account-switching    Owner                  behavior        design
                 behavior                                                    
  -------------------------------------------------------------------------------------------

## 3. Baseline Governance

-   Every requirement must have an owner and an acceptance test before
    release.
-   Any change to role permissions, score finalization, score
    correction, or result visibility must be reflected in both the PRD
    and Security Requirements.
-   Open decisions must be resolved by the named authority; developers
    and designers must not infer competition rules.
-   The approved versions of the PRD and Security Requirements form the
    product and security baseline.
-   The RTM must be updated when requirements, design decisions, APIs,
    or acceptance tests change.
