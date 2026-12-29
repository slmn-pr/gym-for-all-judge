ALTER TABLE "ScoringForm"
ADD COLUMN "configurationId" UUID;

UPDATE "ScoringForm" AS form
SET "configurationId" = active_configuration."id"
FROM (
  SELECT DISTINCT ON ("competitionId") "id", "competitionId"
  FROM "ScoringConfiguration"
  WHERE "isActive" = TRUE
  ORDER BY "competitionId", "version" DESC
) AS active_configuration
WHERE form."competitionId" = active_configuration."competitionId"
  AND form."configurationId" IS NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "ScoringForm" WHERE "configurationId" IS NULL
  ) THEN
    RAISE EXCEPTION 'Every existing ScoringForm requires an active pinned ScoringConfiguration';
  END IF;
END $$;

ALTER TABLE "ScoringForm"
ALTER COLUMN "configurationId" SET NOT NULL,
ADD CONSTRAINT "ScoringForm_pinned_configuration_fkey"
  FOREIGN KEY ("configurationId")
  REFERENCES "ScoringConfiguration"("id")
  ON DELETE RESTRICT;

ALTER TABLE "FinalSubmission"
ADD COLUMN "requestFingerprint" TEXT NOT NULL DEFAULT 'legacy:no-fingerprint';

CREATE UNIQUE INDEX "ScoringConfiguration_one_active_per_competition"
ON "ScoringConfiguration"("competitionId")
WHERE "isActive" = TRUE;
