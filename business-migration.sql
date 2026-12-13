begin;
create table if not exists public.billing_business_state (
 id integer primary key check(id=1), revision uuid not null,
 data jsonb not null check(jsonb_typeof(data)='object')
);
alter table public.billing_business_state enable row level security;
revoke all on public.billing_business_state from public, anon, authenticated;
grant select, insert, update on public.billing_business_state to authenticated;
drop policy if exists business_admin on public.billing_business_state;
create policy business_admin on public.billing_business_state for all to authenticated
using ((select auth.uid())='495e8a28-709d-4bee-afd3-7db4c2ec6203'::uuid)
with check ((select auth.uid())='495e8a28-709d-4bee-afd3-7db4c2ec6203'::uuid);
commit;
