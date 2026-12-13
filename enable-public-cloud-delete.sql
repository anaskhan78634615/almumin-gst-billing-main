-- WARNING: intentionally public workspace. Anyone with the public API can read, modify or delete invoices. Use only sample/non-sensitive data.
begin;
alter table public.billing_shared_invoices enable row level security;
revoke all on public.billing_shared_invoices from public, anon, authenticated;
grant select, delete on public.billing_shared_invoices to anon;
grant insert (id, revision, number, customer, status, payload, updated_at) on public.billing_shared_invoices to anon;
grant update (revision, number, customer, status, payload, updated_at) on public.billing_shared_invoices to anon;
drop policy if exists company_invoice_access on public.billing_shared_invoices;
drop policy if exists shared_invoice_read on public.billing_shared_invoices;
drop policy if exists shared_invoice_insert on public.billing_shared_invoices;
drop policy if exists shared_invoice_update on public.billing_shared_invoices;
drop policy if exists shared_invoice_delete on public.billing_shared_invoices;
create policy shared_invoice_read on public.billing_shared_invoices for select to anon using (true);
create policy shared_invoice_insert on public.billing_shared_invoices for insert to anon with check (true);
create policy shared_invoice_update on public.billing_shared_invoices for update to anon using (true) with check (true);
create policy shared_invoice_delete on public.billing_shared_invoices for delete to anon using (status in ('saved', 'draft'));
commit;
