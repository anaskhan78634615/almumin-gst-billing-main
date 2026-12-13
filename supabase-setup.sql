-- Create table, then restrict access to the company account. Replace email in this file first.
begin;

create table if not exists public.billing_shared_invoices (
  id uuid primary key default gen_random_uuid(),
  revision uuid not null default gen_random_uuid(),
  number text not null default '',
  customer text not null default '',
  status text not null check (status in ('draft', 'saved')),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and coalesce(jsonb_typeof(payload->'rows') = 'array', false)
    and coalesce(payload->>'invoice' = number, false)
  ),
  updated_at timestamptz not null default now(),
  invoice_key text generated always as (
    case when status = 'saved' then lower(btrim(number)) end
  ) stored unique,
  check (status = 'draft' or length(btrim(number)) > 0)
);

commit;
-- Replace the email below with the existing company Auth email before running.
-- This restricts the previously public workspace to that account.
begin;
do $$
declare owner_id uuid; policy_name text;
begin
  select id into owner_id from auth.users where lower(email) = lower('REPLACE_WITH_COMPANY_EMAIL');
  if owner_id is null then raise exception 'Company Auth user not found; replace the email placeholder'; end if;
  execute 'alter table public.billing_shared_invoices enable row level security';
  execute 'revoke all on public.billing_shared_invoices from public, anon, authenticated';
  execute 'grant select, insert, update, delete on public.billing_shared_invoices to authenticated';
  -- Remove existing policies so public access cannot remain through another policy.
  for policy_name in select policyname from pg_policies where schemaname = 'public' and tablename = 'billing_shared_invoices' loop
    execute format('drop policy %I on public.billing_shared_invoices', policy_name);
  end loop;
  execute format('create policy company_invoice_access on public.billing_shared_invoices for all to authenticated using (auth.uid() = %L::uuid) with check (auth.uid() = %L::uuid)', owner_id, owner_id);
end $$;
commit;
