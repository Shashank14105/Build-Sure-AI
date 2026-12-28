BEGIN;

DROP INDEX IF EXISTS ix_reports_assessment_id;

ALTER TABLE reports
    DROP CONSTRAINT IF EXISTS fk_reports_assessment_id;

ALTER TABLE reports
    DROP COLUMN IF EXISTS assessment_id;

COMMIT;
