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
