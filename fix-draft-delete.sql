-- Existing intentionally public test workspace only. Do not use for sensitive customer data.
-- Adds draft deletion without changing read/write policies or existing records.
begin;
drop policy if exists shared_invoice_delete on public.billing_shared_invoices;
create policy shared_invoice_delete on public.billing_shared_invoices for delete to anon using (status in ('saved', 'draft'));
commit;
