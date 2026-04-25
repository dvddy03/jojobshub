alter table public.profiles drop constraint if exists profiles_role_check;

update public.profiles
set role = case
  when role = 'director' then 'admin'
  when role = 'team_lead' then 'manager'
  else role
end;

alter table public.profiles
add constraint profiles_role_check
check (role in ('admin', 'manager', 'operator'));

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  slug text not null,
  status text not null default 'active' check (status in ('draft', 'active', 'completed', 'archived')),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, slug)
);

alter table public.incidents add column if not exists event_id uuid references public.events(id) on delete set null;
alter table public.incidents add column if not exists assigned_to uuid references public.profiles(id) on delete set null;
alter table public.incidents add column if not exists assigned_by uuid references public.profiles(id) on delete set null;

create table if not exists public.event_sites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  unique (event_id, site_id)
);

create table if not exists public.site_memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  site_id uuid not null references public.sites(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin', 'manager', 'operator')),
  created_at timestamptz not null default now(),
  unique (site_id, profile_id)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  site_id uuid references public.sites(id) on delete set null,
  incident_id uuid references public.incidents(id) on delete set null,
  title text not null,
  description text,
  department_code text not null check (department_code in ('security', 'transport', 'accreditation', 'protocol', 'media', 'command')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'critical')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'blocked', 'done')),
  assigned_to uuid references public.profiles(id) on delete set null,
  assigned_by uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  due_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
declare
  org_row record;
  event_row_id uuid;
begin
  for org_row in
    select id, coalesce(active_event_name, name || ' - evenement principal') as event_name
    from public.organizations
  loop
    insert into public.events (organization_id, name, slug, status)
    values (
      org_row.id,
      org_row.event_name,
      regexp_replace(lower(org_row.event_name), '[^a-z0-9]+', '-', 'g'),
      'active'
    )
    on conflict (organization_id, slug) do update
    set name = excluded.name
    returning id into event_row_id;

    insert into public.event_sites (organization_id, event_id, site_id, is_primary)
    select s.organization_id, event_row_id, s.id, s.code = 'HQ'
    from public.sites s
    where s.organization_id = org_row.id
    on conflict (event_id, site_id) do nothing;

    update public.incidents
    set event_id = event_row_id
    where organization_id = org_row.id
      and event_id is null;
  end loop;
end $$;

insert into public.site_memberships (organization_id, site_id, profile_id, role)
select p.organization_id, p.site_id, p.id, p.role
from public.profiles p
where p.site_id is not null
on conflict (site_id, profile_id) do nothing;

alter table public.events enable row level security;
alter table public.event_sites enable row level security;
alter table public.site_memberships enable row level security;
alter table public.tasks enable row level security;

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
before update on public.tasks
for each row
execute function public.handle_updated_at();

drop policy if exists "sites_manage_leads" on public.sites;
create policy "sites_manage_leads"
on public.sites
for all
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.current_role() in ('admin', 'manager')
)
with check (
  organization_id = public.current_organization_id()
  and public.current_role() in ('admin', 'manager')
);

drop policy if exists "events_select_own_org" on public.events;
create policy "events_select_own_org"
on public.events
for select
to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "events_manage_admins" on public.events;
create policy "events_manage_admins"
on public.events
for all
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
)
with check (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
);

drop policy if exists "incidents_update_own_org" on public.incidents;
create policy "incidents_update_own_org"
on public.incidents
for update
to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    public.current_role() in ('admin', 'manager')
    or reported_by = auth.uid()
    or assigned_to = auth.uid()
  )
)
with check (
  organization_id = public.current_organization_id()
  and (
    public.current_role() in ('admin', 'manager')
    or reported_by = auth.uid()
    or assigned_to = auth.uid()
  )
);

drop policy if exists "event_sites_select_own_org" on public.event_sites;
create policy "event_sites_select_own_org"
on public.event_sites
for select
to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "event_sites_manage_admins" on public.event_sites;
create policy "event_sites_manage_admins"
on public.event_sites
for all
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
)
with check (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
);

drop policy if exists "site_memberships_select_own_org" on public.site_memberships;
create policy "site_memberships_select_own_org"
on public.site_memberships
for select
to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "site_memberships_manage_admins" on public.site_memberships;
create policy "site_memberships_manage_admins"
on public.site_memberships
for all
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
)
with check (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
);

drop policy if exists "reports_manage_directors" on public.daily_reports;
create policy "reports_manage_directors"
on public.daily_reports
for all
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
)
with check (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
);

drop policy if exists "tasks_select_own_org" on public.tasks;
create policy "tasks_select_own_org"
on public.tasks
for select
to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "tasks_insert_admins_managers" on public.tasks;
create policy "tasks_insert_admins_managers"
on public.tasks
for insert
to authenticated
with check (
  organization_id = public.current_organization_id()
  and public.current_role() in ('admin', 'manager')
);

drop policy if exists "tasks_update_scope" on public.tasks;
create policy "tasks_update_scope"
on public.tasks
for update
to authenticated
using (
  organization_id = public.current_organization_id()
  and (
    public.current_role() in ('admin', 'manager')
    or assigned_to = auth.uid()
  )
)
with check (
  organization_id = public.current_organization_id()
  and (
    public.current_role() in ('admin', 'manager')
    or assigned_to = auth.uid()
  )
);

drop policy if exists "alert_rules_manage_directors" on public.alert_rules;
create policy "alert_rules_manage_directors"
on public.alert_rules
for all
to authenticated
using (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
)
with check (
  organization_id = public.current_organization_id()
  and public.current_role() = 'admin'
);

do $$
begin
  alter publication supabase_realtime add table public.tasks;
exception
  when duplicate_object then null;
end $$;
