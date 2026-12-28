BEGIN;

DROP TRIGGER IF EXISTS trg_corrective_actions_updated_at
    ON corrective_actions;

DROP FUNCTION IF EXISTS refresh_corrective_action_updated_at();

DROP TABLE IF EXISTS corrective_actions;

COMMIT;
