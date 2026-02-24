-- Create sales_records table
create table if not exists public.sales_records (
  id uuid default gen_random_uuid() primary key,
  date date not null,
  customer_id text,
  customer_name text,
  broker_name text,
  team_code text,
  trading_value numeric default 0,
  transaction_fee numeric default 0,
  margin_fee numeric default 0,
  created_at timestamptz default now()
);

-- Add indexes for common queries
create index if not exists idx_sales_records_date on public.sales_records(date);
create index if not exists idx_sales_records_broker on public.sales_records(broker_name);
create index if not exists idx_sales_records_team on public.sales_records(team_code);

-- Enable RLS
alter table public.sales_records enable row level security;

-- Create policy to allow authenticated users to insert (adjust based on actual roles)
create policy "Enable insert for authenticated users only"
on public.sales_records
for insert
to authenticated
with check (true);

-- Create policy to allow authenticated users to select
create policy "Enable select for authenticated users only"
on public.sales_records
for select
to authenticated
using (true);
