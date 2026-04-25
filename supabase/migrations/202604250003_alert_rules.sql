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

alter table public.alert_rules enable row level security;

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
  and public.current_role() = 'director'
)
with check (
  organization_id = public.current_organization_id()
  and public.current_role() = 'director'
);
