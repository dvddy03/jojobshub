create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  active_event_name text,
  timezone text not null default 'Africa/Dakar',
  created_at timestamptz not null default now()
);

create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  code text not null,
  name text not null,
  city text,
  status text not null default 'monitoring' check (status in ('monitoring', 'warning', 'critical', 'offline')),
  created_at timestamptz not null default now(),
  unique (organization_id, code)
);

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

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  full_name text,
  role text not null check (role in ('admin', 'manager', 'operator')),
  team_code text not null check (team_code in ('security', 'transport', 'accreditation', 'protocol', 'media', 'command')),
  site_id uuid references public.sites(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  site_id uuid references public.sites(id) on delete set null,
  reported_by uuid references public.profiles(id) on delete set null,
  assigned_to uuid references public.profiles(id) on delete set null,
  assigned_by uuid references public.profiles(id) on delete set null,
  source_channel text not null default 'web' check (source_channel in ('web', 'mobile', 'radio', 'sms', 'import')),
  module_code text not null check (module_code in ('security', 'transport', 'accreditation', 'protocol', 'media', 'command')),
  severity text not null default 'medium' check (severity in ('low', 'medium', 'high', 'critical')),
  status text not null default 'new' check (status in ('new', 'acknowledged', 'in_progress', 'resolved', 'closed')),
  title text not null,
  description text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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

create table if not exists public.incident_events (
  id uuid primary key default gen_random_uuid(),
  incident_id uuid not null references public.incidents(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null check (event_type in ('created', 'commented', 'status_changed', 'severity_changed', 'assigned', 'resolved')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  report_date date not null,
  generated_by uuid references public.profiles(id) on delete set null,
  summary jsonb not null default '{}'::jsonb,
  storage_path text,
  created_at timestamptz not null default now(),
  unique (organization_id, report_date)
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

create table if not exists public.alert_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  source_module text not null check (source_module in ('security', 'transport', 'accreditation', 'protocol', 'media', 'command')),
  target_module text not null check (target_module in ('security', 'transport', 'accreditation', 'protocol', 'media', 'command')),
  trigger_severity text not null default 'high' check (trigger_severity in ('low', 'medium', 'high', 'critical')),
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists incidents_set_updated_at on public.incidents;
create trigger incidents_set_updated_at
before update on public.incidents
for each row
execute function public.handle_updated_at();

drop trigger if exists tasks_set_updated_at on public.tasks;
create trigger tasks_set_updated_at
before update on public.tasks
for each row
execute function public.handle_updated_at();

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

alter table public.organizations enable row level security;
alter table public.sites enable row level security;
alter table public.events enable row level security;
alter table public.profiles enable row level security;
alter table public.incidents enable row level security;
alter table public.event_sites enable row level security;
alter table public.site_memberships enable row level security;
alter table public.incident_events enable row level security;
alter table public.daily_reports enable row level security;
alter table public.tasks enable row level security;
alter table public.alert_rules enable row level security;

drop policy if exists "profiles_select_own_org" on public.profiles;
create policy "profiles_select_own_org"
on public.profiles
for select
to authenticated
using (
  id = auth.uid()
  or organization_id = public.current_organization_id()
);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "org_select_own" on public.organizations;
create policy "org_select_own"
on public.organizations
for select
to authenticated
using (id = public.current_organization_id());

drop policy if exists "sites_select_own_org" on public.sites;
create policy "sites_select_own_org"
on public.sites
for select
to authenticated
using (organization_id = public.current_organization_id());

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

drop policy if exists "incidents_select_own_org" on public.incidents;
create policy "incidents_select_own_org"
on public.incidents
for select
to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "incidents_insert_own_org" on public.incidents;
create policy "incidents_insert_own_org"
on public.incidents
for insert
to authenticated
with check (
  organization_id = public.current_organization_id()
  and reported_by = auth.uid()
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

drop policy if exists "events_select_own_org" on public.incident_events;
create policy "events_select_own_org"
on public.incident_events
for select
to authenticated
using (organization_id = public.current_organization_id());

drop policy if exists "events_insert_own_org" on public.incident_events;
create policy "events_insert_own_org"
on public.incident_events
for insert
to authenticated
with check (
  organization_id = public.current_organization_id()
  and actor_id = auth.uid()
);

drop policy if exists "reports_select_own_org" on public.daily_reports;
create policy "reports_select_own_org"
on public.daily_reports
for select
to authenticated
using (organization_id = public.current_organization_id());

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

drop policy if exists "alert_rules_select_own_org" on public.alert_rules;
create policy "alert_rules_select_own_org"
on public.alert_rules
for select
to authenticated
using (organization_id = public.current_organization_id());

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
  alter publication supabase_realtime add table public.sites;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.incidents;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.incident_events;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.tasks;
exception
  when duplicate_object then null;
end $$;
