-- Run after backing up invoices and business data. Existing invoice table is unchanged.
begin;
create table if not exists public.billing_master_records (
 kind text not null check (kind in ('customer','product','meta')),
 key text not null,
 data jsonb not null default '{}'::jsonb,
 deleted boolean not null default false,
 primary key(kind,key)
);
alter table public.billing_master_records enable row level security;
revoke all on public.billing_master_records from public, anon, authenticated;
grant select, insert, update on public.billing_master_records to authenticated;
drop policy if exists master_admin_access on public.billing_master_records;
create policy master_admin_access on public.billing_master_records for all to authenticated
using ((select auth.uid())='495e8a28-709d-4bee-afd3-7db4c2ec6203'::uuid)
with check ((select auth.uid())='495e8a28-709d-4bee-afd3-7db4c2ec6203'::uuid);
commit;
