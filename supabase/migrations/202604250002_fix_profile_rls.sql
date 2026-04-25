create or replace function public.current_organization_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from public.profiles
  where id = auth.uid()
$$;

create or replace function public.current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
$$;

drop policy if exists "profiles_select_own_org" on public.profiles;
create policy "profiles_select_own_org"
on public.profiles
for select
to authenticated
using (
  id = auth.uid()
  or organization_id = public.current_organization_id()
);
