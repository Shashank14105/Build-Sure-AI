BEGIN;

-- Existing report rows stay unlinked; historical assessment IDs are not inferred.
ALTER TABLE reports
    ADD COLUMN assessment_id INTEGER NULL;

ALTER TABLE reports
    ADD CONSTRAINT fk_reports_assessment_id
    FOREIGN KEY (assessment_id)
    REFERENCES construction_risk_assessments (id)
    ON DELETE SET NULL;

CREATE INDEX ix_reports_assessment_id
    ON reports (assessment_id);

COMMIT;
