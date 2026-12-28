#!/bin/sh
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gym_app_migration') THEN
    CREATE ROLE gym_app_migration LOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gym_app_runtime') THEN
    CREATE ROLE gym_app_runtime LOGIN;
  END IF;
END
\$\$;

ALTER ROLE gym_app_migration PASSWORD '${POSTGRES_MIGRATION_PASSWORD:-gym_migration_change_me}';
ALTER ROLE gym_app_runtime PASSWORD '${POSTGRES_RUNTIME_PASSWORD:-gym_runtime_change_me}';

CREATE EXTENSION IF NOT EXISTS pgcrypto;
GRANT CONNECT ON DATABASE "${POSTGRES_DB}" TO gym_app_migration, gym_app_runtime;
ALTER SCHEMA public OWNER TO gym_app_migration;
GRANT USAGE, CREATE ON SCHEMA public TO gym_app_migration;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM gym_app_runtime;
GRANT USAGE ON SCHEMA public TO gym_app_runtime;
REVOKE TEMPORARY ON DATABASE "${POSTGRES_DB}" FROM gym_app_runtime;
SQL
