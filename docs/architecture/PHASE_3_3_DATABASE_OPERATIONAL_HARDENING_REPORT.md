# Phase 3.3 Database Operational Hardening Report

## 1. Executive Summary

Recommendation: **Approved**

PostgreSQL role separation is implemented and verified against the local
PostgreSQL 16 database. The application runtime role cannot own or modify
protected application objects, cannot truncate protected tables, and cannot
disable or remove the immutability and append-only triggers. The migration role
owns the public application schema and remains the only repository role
authorized for schema migrations.

No authentication, application RBAC, competition workflow, or scoring workflow
was implemented.

## 2. Database Roles

| Role | Purpose | Ownership |
|---|---|---|
| `gym_app_runtime` | Application and Prisma runtime connections | No application table, trigger, sequence, type, or schema ownership |
| `gym_app_migration` | Prisma migrations and database administration | Public schema; application tables, sequences, types, indexes, constraints, and triggers created by migrations |

The migration role is a login role with schema-ownership and migration
privileges, not a runtime application role. The runtime role is not granted
superuser, createdb, createrole, replication, or bypassrls attributes.

## 3. Exact Bootstrap Privileges

The Docker bootstrap script creates the roles, sets passwords from deployment
environment variables, creates `pgcrypto`, and establishes the initial schema
boundary:

```sql
CREATE ROLE gym_app_migration LOGIN;
CREATE ROLE gym_app_runtime LOGIN;

ALTER ROLE gym_app_migration PASSWORD '<secret>';
ALTER ROLE gym_app_runtime PASSWORD '<secret>';

CREATE EXTENSION IF NOT EXISTS pgcrypto;
GRANT CONNECT ON DATABASE gym_for_all
  TO gym_app_migration, gym_app_runtime;

ALTER SCHEMA public OWNER TO gym_app_migration;
GRANT USAGE, CREATE ON SCHEMA public TO gym_app_migration;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM gym_app_runtime;
GRANT USAGE ON SCHEMA public TO gym_app_runtime;
REVOKE TEMPORARY ON DATABASE gym_for_all FROM gym_app_runtime;
```

The bootstrap script is
`docker/postgres/init/001-create-database-roles.sh`.

## 4. Exact Migration Grants and Revocations

Migration
`20261228020000_phase_3_3_database_operational_hardening/migration.sql`
enforces the runtime boundary:

```sql
ALTER SCHEMA "public" OWNER TO "gym_app_migration";
GRANT USAGE, CREATE ON SCHEMA "public" TO "gym_app_migration";
REVOKE CREATE ON SCHEMA "public" FROM PUBLIC;
REVOKE CREATE ON SCHEMA "public" FROM "gym_app_runtime";
GRANT USAGE ON SCHEMA "public" TO "gym_app_runtime";

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA "public"
  TO "gym_app_runtime";
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA "public"
  TO "gym_app_runtime";
GRANT USAGE ON TYPE
  "Role",
  "AccountStatus",
  "TeamStatus",
  "JudgeAssignmentStatus",
  "SessionStatus",
  "ScoringFormStatus"
TO "gym_app_runtime";

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE
  "FinalSubmission",
  "CriterionSnapshot",
  "ScoreCorrection",
  "AuditEvent"
FROM "gym_app_runtime";

REVOKE TRUNCATE ON ALL TABLES IN SCHEMA "public"
  FROM "gym_app_runtime";
REVOKE REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA "public"
  FROM "gym_app_runtime";

ALTER DEFAULT PRIVILEGES IN SCHEMA "public"
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES
  TO "gym_app_runtime";
ALTER DEFAULT PRIVILEGES IN SCHEMA "public"
GRANT USAGE, SELECT ON SEQUENCES
  TO "gym_app_runtime";
ALTER DEFAULT PRIVILEGES IN SCHEMA "public"
GRANT USAGE ON TYPES
  TO "gym_app_runtime";
```

The runtime role retains `SELECT`, `INSERT`, and where required `UPDATE`,
`DELETE` for ordinary application tables. It is explicitly denied
`UPDATE`/`DELETE` on `FinalSubmission`, `CriterionSnapshot`,
`ScoreCorrection`, and `AuditEvent`. It has no `TRUNCATE`, `REFERENCES`,
`TRIGGER`, schema `CREATE`, or table/trigger `DDL` privilege.

The protected row triggers remain:

- `FinalSubmission_immutable`
- `CriterionSnapshot_immutable`
- `ScoreCorrection_append_only`
- `AuditEvent_append_only`

## 5. Files Changed

- `docker/postgres/init/001-create-database-roles.sh`
- `docker-compose.yml`
- `packages/database/prisma/migrations/20261228020000_phase_3_3_database_operational_hardening/migration.sql`
- `packages/database/src/DatabaseOperationalHardening.integration.test.ts`
- `packages/database/src/PersistenceRemediation.integration.test.ts`
- `packages/database/src/PrismaRepositories.ts`
- `packages/database/package.json`
- `turbo.json`
- `.env.example`
- `apps/api/.env.example`
- `packages/database/.env.example`
- `README.md`
- `docs/architecture/PHASE_3_3_DATABASE_OPERATIONAL_HARDENING_REPORT.md`

## 6. Configuration

Runtime application connections use `DATABASE_URL` and authenticate as
`gym_app_runtime`.

Migration deployments use `MIGRATION_DATABASE_URL` and authenticate as
`gym_app_migration`. For example:

```powershell
$env:DATABASE_URL='postgresql://gym_app_migration:<secret>@host:5432/gym_for_all?schema=public'
pnpm db:deploy
```

The application should not use `MIGRATION_DATABASE_URL` at runtime.
The Docker Compose configuration accepts separate migration and runtime
password variables and does not contain real credentials.

## 7. Tests Executed

### PostgreSQL migration deployment

- PostgreSQL 16, local Docker Compose database
- Deployment role: `gym_app_migration`
- Prisma migrations: 3 migrations found
- Migration `20261228020000_phase_3_3_database_operational_hardening`
  deployed successfully

### Workspace build

- Command: `pnpm build`
- Result: 6 build tasks successful

### PostgreSQL integration tests

- Command:
  `pnpm --filter @repo/database test`
- Test runner: Node test runner, PostgreSQL integration tests serialized
  to prevent reset contention
- Runtime role: `gym_app_runtime`
- Migration role: `gym_app_migration`
- Result: 15 tests passed, 0 failed

Verified runtime-role behavior:

- Required application insert and read operations passed.
- Direct `FinalSubmission` and `CriterionSnapshot` update/delete operations
  failed.
- Direct `ScoreCorrection` and `AuditEvent` update/delete operations failed.
- `TRUNCATE` failed for protected tables.
- Trigger `DROP` and trigger disable attempts failed.
- Table `ALTER` and `DROP` attempts failed.
- Persistent table creation attempts failed.
- Runtime connection identity was exactly `gym_app_runtime`.

Verified migration-role behavior:

- Connection identity was exactly `gym_app_migration`.
- Authorized temporary `ALTER TABLE` test passed and was rolled back.
- Authorized test table creation passed and was removed.
- Migration-role schema ownership and migration deployment passed.

The concurrent correction implementation was changed to use a
`pg_advisory_xact_lock` keyed by the final submission instead of row `FOR
UPDATE`, preserving serialization without requiring protected-record update
privileges.

## 8. Security Limitations

- Database migration and infrastructure superusers remain able to modify or
  disable PostgreSQL protections. They must be isolated to deployment
  operations and excluded from application configuration.
- The migration role is authorized to drop triggers or alter tables and can
  therefore bypass protections when deliberately used for maintenance.
- PostgreSQL cannot prevent a principal that has valid administrative ownership
  from changing the schema. The boundary prevents the application runtime role
  from doing so.
- Application authentication and RBAC remain intentionally unimplemented.
- Backups and disaster recovery are operational controls outside this phase.
- Existing stakeholder decisions for retention, exports, and totals remain
  unresolved and unchanged.

## 9. Production Deployment Requirements

1. Provision `gym_app_migration` and `gym_app_runtime` before the migration
   deploy using a PostgreSQL administrator.
2. Put real role passwords only in the deployment secret manager or secret
   environment variables.
3. Deploy migrations using `MIGRATION_DATABASE_URL` with
   `gym_app_migration`.
4. Use `DATABASE_URL` with `gym_app_runtime` for the API and test processes.
5. Revoke all application credential use of the migration URL at runtime.
6. Verify role attributes, schema ownership, runtime table privileges, trigger
   definitions, and migration status after deployment.
7. Do not expose the PostgreSQL superuser or migration credential to application
   containers or developer `.env` files.
8. Run the PostgreSQL integration suite against a dedicated test database before
   production promotion.

## 10. Completion Decision

All Phase 3.3 completion criteria are satisfied:

1. Runtime and migration roles are separated.
2. The runtime role does not own application tables or protected triggers.
3. The runtime role cannot bypass or remove database protections.
4. Required application operations continue to work.
5. All PostgreSQL integration tests passed.
6. No real credentials are committed.

Phase 4 must not begin as part of this task.
