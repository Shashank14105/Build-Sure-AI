BEGIN;

CREATE TABLE corrective_actions (
    id SERIAL PRIMARY KEY,
    project_id INTEGER NOT NULL,
    finding_type VARCHAR(50) NOT NULL,
    finding_id INTEGER NULL,
    assessment_id INTEGER NULL,
    alert_id INTEGER NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    severity VARCHAR(50) NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    source_key VARCHAR(255) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ NULL,

    CONSTRAINT fk_corrective_actions_project
        FOREIGN KEY (project_id)
        REFERENCES projects (id)
        ON DELETE RESTRICT,
    CONSTRAINT fk_corrective_actions_assessment
        FOREIGN KEY (assessment_id)
        REFERENCES construction_risk_assessments (id)
        ON DELETE SET NULL,
    CONSTRAINT fk_corrective_actions_alert
        FOREIGN KEY (alert_id)
        REFERENCES alerts (id)
        ON DELETE SET NULL,
    CONSTRAINT ck_corrective_actions_finding_type
        CHECK (
            finding_type IN (
                'safety',
                'ppe',
                'site_risk',
                'compliance',
                'insurance'
            )
        ),
    CONSTRAINT ck_corrective_actions_status
        CHECK (status IN ('pending', 'in_progress', 'completed'))
);

CREATE INDEX ix_corrective_actions_project_id
    ON corrective_actions (project_id);

CREATE INDEX ix_corrective_actions_project_status
    ON corrective_actions (project_id, status);

CREATE INDEX ix_corrective_actions_finding
    ON corrective_actions (finding_type, finding_id);

CREATE INDEX ix_corrective_actions_assessment_id
    ON corrective_actions (assessment_id);

CREATE INDEX ix_corrective_actions_alert_id
    ON corrective_actions (alert_id);

CREATE UNIQUE INDEX uq_corrective_actions_project_source
    ON corrective_actions (project_id, source_key)
    WHERE source_key IS NOT NULL;

CREATE OR REPLACE FUNCTION refresh_corrective_action_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_corrective_actions_updated_at
BEFORE UPDATE ON corrective_actions
FOR EACH ROW
EXECUTE FUNCTION refresh_corrective_action_updated_at();

COMMIT;
