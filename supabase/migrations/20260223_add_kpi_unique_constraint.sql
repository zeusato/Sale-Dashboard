-- Add unique constraint to kpis table to support upsert
ALTER TABLE kpis 
ADD CONSTRAINT kpis_broker_id_year_month_key UNIQUE (broker_id, year, month);
