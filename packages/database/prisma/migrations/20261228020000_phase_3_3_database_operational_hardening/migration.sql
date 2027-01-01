DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gym_app_migration') THEN
    EXECUTE 'ALTER SCHEMA "public" OWNER TO "gym_app_migration"';
    GRANT USAGE, CREATE ON SCHEMA "public" TO "gym_app_migration";
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gym_app_runtime') THEN
    REVOKE CREATE ON SCHEMA "public" FROM PUBLIC;
    REVOKE CREATE ON SCHEMA "public" FROM "gym_app_runtime";
    GRANT USAGE ON SCHEMA "public" TO "gym_app_runtime";

    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA "public" TO "gym_app_runtime";
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA "public" TO "gym_app_runtime";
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

    REVOKE TRUNCATE ON ALL TABLES IN SCHEMA "public" FROM "gym_app_runtime";
    REVOKE REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA "public" FROM "gym_app_runtime";
    REVOKE ALL ON SCHEMA "public" FROM "gym_app_runtime";
    GRANT USAGE ON SCHEMA "public" TO "gym_app_runtime";

    ALTER DEFAULT PRIVILEGES IN SCHEMA "public"
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "gym_app_runtime";
    ALTER DEFAULT PRIVILEGES IN SCHEMA "public"
    GRANT USAGE, SELECT ON SEQUENCES TO "gym_app_runtime";
    ALTER DEFAULT PRIVILEGES IN SCHEMA "public"
    GRANT USAGE ON TYPES TO "gym_app_runtime";

    REVOKE UPDATE, DELETE ON TABLE
      "FinalSubmission",
      "CriterionSnapshot",
      "ScoreCorrection",
      "AuditEvent"
    FROM "gym_app_runtime";
  END IF;
END
$$;
