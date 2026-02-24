-- 1. Remove the old foreign key constraint that restricts broker_id to the employees table
-- This is necessary because we now store both broker_id and team_code in this column.
ALTER TABLE kpis DROP CONSTRAINT IF EXISTS kpis_broker_id_fkey;

-- 2. Add the unique constraint to support UPSERT (onConflict)
-- This ensures we only have one KPI per subject per year per month (0 = yearly).
ALTER TABLE kpis DROP CONSTRAINT IF EXISTS kpis_broker_id_year_month_key;
ALTER TABLE kpis ADD CONSTRAINT kpis_broker_id_year_month_key UNIQUE (broker_id, year, month);
