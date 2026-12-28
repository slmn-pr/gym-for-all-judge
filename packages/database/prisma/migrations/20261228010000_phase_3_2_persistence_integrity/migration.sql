ALTER TABLE "EffectiveCriterionValue"
ADD COLUMN "isCurrent" BOOLEAN NOT NULL DEFAULT TRUE;

CREATE UNIQUE INDEX "EffectiveCriterionValue_one_current_per_field"
ON "EffectiveCriterionValue"("finalSubmissionId", "criterionId")
WHERE "isCurrent" = TRUE;

ALTER TABLE "ScoreCorrection"
ADD CONSTRAINT "ScoreCorrection_reason_not_blank"
CHECK (btrim("reason") <> '');

CREATE OR REPLACE FUNCTION reject_final_submission_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'FinalSubmission and CriterionSnapshot records are immutable'
  USING ERRCODE = '55000';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "FinalSubmission_immutable"
BEFORE UPDATE OR DELETE ON "FinalSubmission"
FOR EACH ROW EXECUTE FUNCTION reject_final_submission_mutation();

CREATE TRIGGER "CriterionSnapshot_immutable"
BEFORE UPDATE OR DELETE ON "CriterionSnapshot"
FOR EACH ROW EXECUTE FUNCTION reject_final_submission_mutation();

CREATE OR REPLACE FUNCTION reject_history_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'append-only history record cannot be updated or deleted'
  USING ERRCODE = '55000';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "ScoreCorrection_append_only"
BEFORE UPDATE OR DELETE ON "ScoreCorrection"
FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();

CREATE TRIGGER "AuditEvent_append_only"
BEFORE UPDATE OR DELETE ON "AuditEvent"
FOR EACH ROW EXECUTE FUNCTION reject_history_mutation();
