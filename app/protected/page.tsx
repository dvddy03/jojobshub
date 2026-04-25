import { IncidentCreateForm } from "@/components/incident-create-form";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/server";
import {
  AlertTriangle,
  ClipboardList,
  Layers3,
  MapPinned,
  ShieldCheck,
  Siren,
  UsersRound,
} from "lucide-react";
import { redirect } from "next/navigation";

const activeModuleCodes = [
  "security",
  "transport",
  "accreditation",
  "protocol",
  "media",
] as const;

type SiteRow = {
  id: string;
  code: string;
  name: string;
  status: string;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
  role: string;
  team_code: string;
  site_id: string | null;
};

function formatModuleName(value: string) {
  const labels: Record<string, string> = {
    security: "Securite",
    transport: "Transport",
    accreditation: "Accreditation",
    protocol: "Protocole",
    media: "Medias",
    command: "Commandement",
  };

  return labels[value] ?? value;
}

function formatSeverity(value: string) {
  const labels: Record<string, string> = {
    low: "Faible",
    medium: "Moyenne",
    high: "Elevee",
    critical: "Critique",
  };

  return labels[value] ?? value;
}

function formatStatus(value: string) {
  const labels: Record<string, string> = {
    new: "Nouveau",
    acknowledged: "Accuse",
    in_progress: "En cours",
    resolved: "Resolue",
    closed: "Cloturee",
    monitoring: "Surveillance",
    warning: "Alerte",
    critical: "Critique",
    offline: "Hors ligne",
  };

  return labels[value] ?? value;
}

function formatTaskPriority(value: string) {
  const labels: Record<string, string> = {
    low: "Faible",
    medium: "Moyenne",
    high: "Elevee",
    critical: "Critique",
  };

  return labels[value] ?? value;
}

function formatTaskStatus(value: string) {
  const labels: Record<string, string> = {
    todo: "A faire",
    in_progress: "En cours",
    blocked: "Bloquee",
    done: "Terminee",
  };

  return labels[value] ?? value;
}

function toneForSite(status: string) {
  if (status === "critical" || status === "offline") {
    return "bg-red-100 text-red-700";
  }

  if (status === "warning") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-emerald-100 text-emerald-700";
}

function toneForIncident(severity: string, status: string) {
  if (severity === "critical" && !["resolved", "closed"].includes(status)) {
    return "bg-red-100 text-red-700";
  }

  if (severity === "high") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-slate-100 text-slate-700";
}

export default async function ProtectedPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/auth/login");
  }

  const profileResponse = await supabase
    .from("profiles")
    .select("full_name, role, organization_id")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileResponse.error) {
    redirect(
      `/auth/error?error=${encodeURIComponent(profileResponse.error.message)}`,
    );
  }

  if (!profileResponse.data) {
    redirect("/setup");
  }

  const email = data.user.email ?? "utilisateur";
  const profile = profileResponse.data;

  const [
    organizationResponse,
    sitesCountResponse,
    criticalIncidentsResponse,
    tasksCountResponse,
    alertRulesCountResponse,
    profilesResponse,
    sitesResponse,
    recentIncidentsResponse,
    recentTasksResponse,
  ] = await Promise.all([
    supabase
      .from("organizations")
      .select("name, active_event_name")
      .eq("id", profile.organization_id)
      .maybeSingle(),
    supabase
      .from("sites")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id),
    supabase
      .from("incidents")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id)
      .eq("severity", "critical")
      .not("status", "in", '("resolved","closed")'),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id)
      .not("status", "eq", "done"),
    supabase
      .from("alert_rules")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id)
      .eq("enabled", true),
    supabase
      .from("profiles")
      .select("id, full_name, role, team_code, site_id")
      .eq("organization_id", profile.organization_id),
    supabase
      .from("sites")
      .select("id, code, name, status")
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: true }),
    supabase
      .from("incidents")
      .select(
        "id, title, severity, status, module_code, site_id, occurred_at, created_at",
      )
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("tasks")
      .select(
        "id, title, priority, status, department_code, site_id, assigned_to, created_at",
      )
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false })
      .limit(4),
  ]);

  const responses = [
    organizationResponse,
    sitesCountResponse,
    criticalIncidentsResponse,
    tasksCountResponse,
    alertRulesCountResponse,
    profilesResponse,
    sitesResponse,
    recentIncidentsResponse,
    recentTasksResponse,
  ];

  const failingResponse = responses.find((response) => response.error);

  if (failingResponse?.error) {
    redirect(
      `/auth/error?error=${encodeURIComponent(failingResponse.error.message)}`,
    );
  }

  const organizationName = organizationResponse.data?.name;
  const activeEventName = organizationResponse.data?.active_event_name;
  const sites = (sitesResponse.data ?? []) as SiteRow[];
  const sitesMap = new Map(sites.map((site) => [site.id, site]));
  const recentIncidents = recentIncidentsResponse.data ?? [];
  const recentTasks = recentTasksResponse.data ?? [];
  const profiles = (profilesResponse.data ?? []) as ProfileRow[];
  const profilesById = new Map(profiles.map((member) => [member.id, member]));
  const modulesConnected = new Set(
    profiles
      .map((item) => item.team_code)
      .filter((code) => activeModuleCodes.includes(code as (typeof activeModuleCodes)[number])),
  ).size;
  const managersCount = profiles.filter((member) => member.role === "manager").length;
  const operatorsCount = profiles.filter((member) => member.role === "operator").length;
  const recentTeamMembers = profiles.slice(0, 4);

  const kpis = [
    {
      label: "Sites suivis",
      value: String(sitesCountResponse.count ?? 0).padStart(2, "0"),
      tone: "stable",
      helper: `${sites.length} sites relies`,
    },
    {
      label: "Incidents critiques",
      value: String(criticalIncidentsResponse.count ?? 0).padStart(2, "0"),
      tone: (criticalIncidentsResponse.count ?? 0) > 0 ? "warning" : "good",
      helper:
        (criticalIncidentsResponse.count ?? 0) > 0
          ? "Action immediate requise"
          : "Aucun incident critique ouvert",
    },
    {
      label: "Regles d'alerte",
      value: String(alertRulesCountResponse.count ?? 0).padStart(2, "0"),
      tone: (alertRulesCountResponse.count ?? 0) > 0 ? "good" : "warning",
      helper:
        (alertRulesCountResponse.count ?? 0) > 0
          ? "Regles actives"
          : "Aucune regle active pour l'instant",
    },
    {
      label: "Tasks ouvertes",
      value: String(tasksCountResponse.count ?? 0).padStart(2, "0"),
      tone: (tasksCountResponse.count ?? 0) > 0 ? "warning" : "good",
      helper:
        (tasksCountResponse.count ?? 0) > 0
          ? "Consignes encore a traiter"
          : "Aucune task en attente",
    },
    {
      label: "Modules branches",
      value: `${String(modulesConnected).padStart(2, "0")}/05`,
      tone: modulesConnected >= 3 ? "good" : "warning",
      helper: "Mesure calculee a partir des profils equipes",
    },
  ] as const;

  return (
    <div className="grid gap-6">
      <section className="rounded-[32px] border border-primary/10 bg-gradient-to-br from-primary to-sky-800 p-6 text-primary-foreground shadow-[0_35px_90px_-50px_rgba(22,53,92,0.9)] sm:p-8">
        <p className="text-xs uppercase tracking-[0.24em] text-primary-foreground/70">
          Espace protege
        </p>
        <h1 className="mt-3 text-3xl font-black sm:text-4xl">
          Tableau de commandement
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-primary-foreground/85 sm:text-base">
          Donnees reelles de l&apos;organisation connectee. Les KPI, sites et
          incidents affiches ci-dessous proviennent directement de Supabase.
        </p>
        <div className="mt-5 flex flex-wrap gap-3 text-xs uppercase tracking-[0.2em] text-primary-foreground/75">
          <span>{profile.full_name ?? "Profil directeur"}</span>
          <span>{profile.role}</span>
          <span>{email}</span>
          {organizationName ? <span>{organizationName}</span> : null}
          {activeEventName ? <span>{activeEventName}</span> : null}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {kpis.map((item) => (
          <article
            key={item.label}
            className="rounded-[24px] border border-white/80 bg-white/90 p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{item.label}</p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-3xl font-black text-primary">{item.value}</p>
              <span
                className={[
                  "rounded-full px-3 py-1 text-xs font-semibold",
                  item.tone === "good" && "bg-emerald-100 text-emerald-800",
                  item.tone === "warning" && "bg-amber-100 text-amber-800",
                  item.tone === "stable" && "bg-slate-100 text-slate-700",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {item.tone === "good"
                  ? "actif"
                  : item.tone === "warning"
                    ? "attention"
                    : "ok"}
              </span>
            </div>
            <p className="mt-3 text-xs uppercase tracking-[0.18em] text-slate-400">
              {item.helper}
            </p>
          </article>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <Siren className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">
              Incidents recents
            </h2>
          </div>

          <div className="mt-5 space-y-3">
            {recentIncidents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-sm text-slate-500">
                Aucun incident pour l&apos;instant. Utilise le formulaire a
                droite pour creer le premier.
              </div>
            ) : (
              recentIncidents.map((incident) => {
                const site = incident.site_id ? sitesMap.get(incident.site_id) : null;

                return (
                  <div
                    key={incident.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={toneForIncident(incident.severity, incident.status)}>
                            {formatSeverity(incident.severity)}
                          </Badge>
                          <Badge variant="secondary" className="border-0">
                            {formatStatus(incident.status)}
                          </Badge>
                          <Badge variant="outline" className="border-slate-200 bg-white">
                            {formatModuleName(incident.module_code)}
                          </Badge>
                        </div>
                        <h3 className="text-base font-semibold text-primary">
                          {incident.title}
                        </h3>
                        <p className="text-sm text-slate-600">
                          {site ? `${site.code} - ${site.name}` : "Site non specifie"}
                        </p>
                      </div>

                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
                        {new Date(incident.occurred_at).toLocaleString("fr-FR")}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </article>

        <IncidentCreateForm
          sites={sites.map((site) => ({
            id: site.id,
            code: site.code,
            name: site.name,
          }))}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <ClipboardList className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Tasks recentes</h2>
          </div>

          <div className="mt-5 space-y-3">
            {recentTasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-sm text-slate-500">
                Aucune task pour l&apos;instant.
              </div>
            ) : (
              recentTasks.map((task) => {
                const site = task.site_id ? sitesMap.get(task.site_id) : null;
                const assignee = task.assigned_to
                  ? profilesById.get(task.assigned_to)
                  : null;

                return (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          task.priority === "critical"
                            ? "bg-red-100 text-red-700"
                            : task.priority === "high"
                              ? "bg-amber-100 text-amber-800"
                              : task.priority === "medium"
                                ? "bg-sky-100 text-sky-800"
                                : "bg-slate-100 text-slate-700"
                        }
                      >
                        {formatTaskPriority(task.priority)}
                      </Badge>
                      <Badge
                        className={
                          task.status === "done"
                            ? "bg-emerald-100 text-emerald-800"
                            : task.status === "blocked"
                              ? "bg-red-100 text-red-700"
                              : task.status === "in_progress"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-700"
                        }
                      >
                        {formatTaskStatus(task.status)}
                      </Badge>
                      <Badge variant="outline" className="border-slate-200 bg-white">
                        {formatModuleName(task.department_code)}
                      </Badge>
                    </div>
                    <p className="mt-3 font-semibold text-primary">{task.title}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {site ? `${site.code} - ${site.name}` : "Site non specifie"}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      {assignee?.full_name
                        ? `Assignee a ${assignee.full_name}`
                        : "Aucun operateur assigne"}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </article>

        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <Layers3 className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Rythme operationnel</h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-primary">Incidents ouverts</p>
              <p className="mt-2 text-3xl font-black text-primary">
                {String(
                  (recentIncidents.filter((incident) =>
                    !["resolved", "closed"].includes(incident.status),
                  ).length ?? 0),
                ).padStart(2, "0")}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-primary">Tasks a suivre</p>
              <p className="mt-2 text-3xl font-black text-primary">
                {String(tasksCountResponse.count ?? 0).padStart(2, "0")}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4">
            <p className="text-sm leading-6 text-emerald-900">
              Le produit dispose maintenant de deux briques terrain utiles :
              `Incidents` pour signaler et `Tasks` pour faire executer.
            </p>
          </div>
        </article>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <MapPinned className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Sites monitorEs</h2>
          </div>
          <div className="mt-5 space-y-3">
            {sites.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-sm text-slate-500">
                Aucun site configure pour le moment.
              </div>
            ) : (
              sites.map((site) => (
                <div
                  key={site.id}
                  className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-slate-50/80 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-primary">
                      {site.code} - {site.name}
                    </p>
                    <p className="text-sm text-slate-500">
                      Statut courant du site
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${toneForSite(site.status)}`}>
                    {formatStatus(site.status)}
                  </span>
                </div>
              ))
            )}
          </div>
        </article>

        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <Layers3 className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">
              Lecture de l&apos;organisation
            </h2>
          </div>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-primary">Organisation</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {organizationName ?? "Organisation non nommee"}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-primary">Evenement</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {activeEventName ?? "Aucun evenement actif renseigne"}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-primary">Modules relies</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {modulesConnected} module(s) metier sur 5 ont au moins un profil
                rattache.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-primary">Alertes</p>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {alertRulesCountResponse.count ?? 0} regle(s) active(s) dans la
                base.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/90 p-4">
            <div className="flex items-center gap-3 text-amber-900">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="text-base font-bold">Prochaine etape logique</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-amber-900/85">
              Le dashboard est maintenant branche sur des donnees reelles. Le
              meilleur enchainement est de construire l&apos;ecran complet
              `incidents` avec filtres, detail et mise a jour de statut.
            </p>
          </div>
        </article>
      </section>

      <section className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <UsersRound className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Lecture equipe</h2>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-primary">Managers actifs</p>
              <p className="mt-2 text-3xl font-black text-primary">
                {String(managersCount).padStart(2, "0")}
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Responsables capables d&apos;assigner et de suivre le terrain.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-semibold text-primary">Operateurs actifs</p>
              <p className="mt-2 text-3xl font-black text-primary">
                {String(operatorsCount).padStart(2, "0")}
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Profils mobilisables pour le traitement des incidents.
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4">
            <div className="flex items-center gap-3 text-amber-900">
              <ShieldCheck className="h-5 w-5" />
              <h3 className="text-base font-bold">Regle d&apos;assignation</h3>
            </div>
            <p className="mt-3 text-sm leading-6 text-amber-900/85">
              Les incidents affichent d&apos;abord les operateurs du bon
              departement sur le meme site, puis les renforts des autres sites.
              Si aucun nom n&apos;apparait, ajoute le bon departement ou un
              nouveau rattachement depuis `Equipe`.
            </p>
          </div>
        </article>

        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Derniers profils crees</h2>
          </div>

          <div className="mt-5 space-y-3">
            {recentTeamMembers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-sm text-slate-500">
                Aucun profil d&apos;equipe n&apos;a encore ete cree.
              </div>
            ) : (
              recentTeamMembers.map((member) => {
                const site = member.site_id ? sitesMap.get(member.site_id) : null;

                return (
                  <div
                    key={member.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          member.role === "admin"
                            ? "bg-primary/10 text-primary"
                            : member.role === "manager"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                        }
                      >
                        {member.role}
                      </Badge>
                      <Badge variant="outline" className="border-slate-200 bg-white">
                        {formatModuleName(member.team_code)}
                      </Badge>
                    </div>
                    <p className="mt-3 font-semibold text-primary">
                      {member.full_name ?? "Utilisateur sans nom"}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {site ? `${site.code} - ${site.name}` : "Site non precise"}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </article>
      </section>
    </div>
  );
}
