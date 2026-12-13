-- Existing invoice table only. No invoice rows are changed or deleted.
-- Run as project administrator after backup and before deploying the secure app.
begin;
alter table public.billing_shared_invoices enable row level security;
revoke all on table public.billing_shared_invoices from public, anon, authenticated;
-- Remove every old policy on this dedicated single-admin invoice table.
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='billing_shared_invoices' loop
    execute format('drop policy %I on public.billing_shared_invoices', p.policyname);
  end loop;
end $$;
grant select, delete on public.billing_shared_invoices to authenticated;
grant insert (id, revision, number, customer, status, payload, updated_at) on public.billing_shared_invoices to authenticated;
grant update (revision, number, customer, status, payload, updated_at) on public.billing_shared_invoices to authenticated;
create policy admin_invoice_access on public.billing_shared_invoices for all to authenticated
using ((select auth.uid()) = '495e8a28-709d-4bee-afd3-7db4c2ec6203'::uuid)
with check ((select auth.uid()) = '495e8a28-709d-4bee-afd3-7db4c2ec6203'::uuid);
commit;
