
-- Migration: Create Organizational Structure Tables

-- 1. Create Branches Table
CREATE TABLE IF NOT EXISTS branches (
    branch_code INTEGER PRIMARY KEY,
    branch_name TEXT NOT NULL,
    director_id TEXT REFERENCES employees(broker_id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create Brokerage Centers (Trung tâm MG) Table
CREATE TABLE IF NOT EXISTS brokerage_centers (
    center_code TEXT PRIMARY KEY,
    center_name TEXT NOT NULL,
    branch_code INTEGER REFERENCES branches(branch_code),
    director_id TEXT REFERENCES employees(broker_id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create Teams Table
CREATE TABLE IF NOT EXISTS teams (
    team_code TEXT PRIMARY KEY,
    team_name TEXT,
    branch_code INTEGER REFERENCES branches(branch_code),
    leader_id TEXT REFERENCES employees(broker_id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE brokerage_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;

-- Public Read Policy (for authenticated users)
CREATE POLICY "Enable read access for authenticated users" ON branches FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON brokerage_centers FOR SELECT TO authenticated USING (true);
CREATE POLICY "Enable read access for authenticated users" ON teams FOR SELECT TO authenticated USING (true);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_brokerage_centers_branch ON brokerage_centers(branch_code);
CREATE INDEX IF NOT EXISTS idx_teams_branch ON teams(branch_code);
CREATE INDEX IF NOT EXISTS idx_teams_leader ON teams(leader_id);
