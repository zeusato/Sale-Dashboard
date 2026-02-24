
-- Migration: Optimize Search Performance

-- 1. Enable pg_trgm extension for fuzzy search (trigrams)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Add GIN indexes for fast text search on employees
-- This speeds up `ilike '%query%'` significantly
CREATE INDEX IF NOT EXISTS idx_employees_full_name_trgm ON employees USING gin (full_name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_employees_broker_id_trgm ON employees USING gin (broker_id gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_employees_team_code_trgm ON employees USING gin (team_code gin_trgm_ops);

-- 3. Add index for foreign keys in organizational tables (standard practice)
CREATE INDEX IF NOT EXISTS idx_branches_director ON branches(director_id);
CREATE INDEX IF NOT EXISTS idx_brokerage_centers_director ON brokerage_centers(director_id);
-- idx_teams_leader already in previous migration, but good to ensure
CREATE INDEX IF NOT EXISTS idx_teams_leader ON teams(leader_id);

-- 4. Analyze tables to update statistics
ANALYZE employees;
ANALYZE branches;
ANALYZE teams;
