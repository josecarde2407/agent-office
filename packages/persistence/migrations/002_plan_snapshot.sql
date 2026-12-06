-- Preserve the exact approved plan independently of mutable step status/results.
ALTER TABLE executions ADD COLUMN plan_snapshot TEXT CHECK(plan_snapshot IS NULL OR (json_valid(plan_snapshot) AND json_type(plan_snapshot)='object'));
