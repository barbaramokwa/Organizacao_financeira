-- Rode no Supabase: SQL Editor > New query > Run
create table categories(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  type text not null check (type in ('renda','caixinha','fixo','variavel')),
  keywords text default '',
  position int default 0);
create table transactions(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  description text not null,
  amount numeric(12,2) not null,
  category_id uuid references categories on delete set null,
  created_at timestamptz default now());
create index on transactions(user_id,date);
create table monthly(
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  month text not null,
  field text not null,
  value numeric(12,2) not null default 0,
  primary key(user_id,month,field));
alter table categories enable row level security;
alter table transactions enable row level security;
alter table monthly enable row level security;
create policy own_categories on categories for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy own_transactions on transactions for all using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy own_monthly on monthly for all using (user_id=auth.uid()) with check (user_id=auth.uid());
