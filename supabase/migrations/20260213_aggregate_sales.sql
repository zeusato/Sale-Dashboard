-- Drop specific columns as requested by user
ALTER TABLE sales_records 
DROP COLUMN IF EXISTS customer_id,
DROP COLUMN IF EXISTS customer_name,
DROP COLUMN IF EXISTS customer_group,
DROP COLUMN IF EXISTS account_type,
DROP COLUMN IF EXISTS tx_count;

-- Add broker_id column if it doesn't exist
ALTER TABLE sales_records 
ADD COLUMN IF NOT EXISTS broker_id text;

-- Add index on (date, broker_id) for performance and uniqueness checking
CREATE INDEX IF NOT EXISTS idx_sales_records_date_broker 
ON sales_records (report_date, broker_id);
