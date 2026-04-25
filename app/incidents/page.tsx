import { IncidentAssignmentForm } from "@/components/incident-assignment-form";
import { IncidentCommentForm } from "@/components/incident-comment-form";
import { IncidentCreateForm } from "@/components/incident-create-form";
import { IncidentStatusForm } from "@/components/incident-status-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { AlertTriangle, Filter, ListChecks, MessageSquareText } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

type SearchParams = Promise<{
  id?: string;
  q?: string;
  status?: string;
  module?: string;
  site?: string;
}>;

type SiteRow = {
  id: string;
  code: string;
  name: string;
  status: string;
};

type SiteMembershipRow = {
  profile_id: string;
  site_id: string;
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
  };

  return labels[value] ?? value;
}

function formatEventType(value: string) {
  const labels: Record<string, string> = {
    created: "Creation",
    commented: "Commentaire",
    status_changed: "Changement de statut",
    severity_changed: "Changement de gravite",
    assigned: "Assignation",
    resolved: "Resolution",
  };

  return labels[value] ?? value;
}

function incidentTone(severity: string, status: string) {
  if (severity === "critical" && !["resolved", "closed"].includes(status)) {
    return "bg-red-100 text-red-700";
  }

  if (severity === "high") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-slate-100 text-slate-700";
}

function buildIncidentLink(
  baseId: string,
  params: {
    q: string;
    status: string;
    module: string;
    site: string;
  },
) {
  const search = new URLSearchParams();

  if (baseId) search.set("id", baseId);
  if (params.q) search.set("q", params.q);
  if (params.status) search.set("status", params.status);
  if (params.module) search.set("module", params.module);
  if (params.site) search.set("site", params.site);

  const query = search.toString();
  return query ? `/incidents?${query}` : "/incidents";
}

export default async function IncidentsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    redirect("/auth/login");
  }

  const profileResponse = await supabase
    .from("profiles")
    .select("organization_id")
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

  const organizationId = profileResponse.data.organization_id;

  const q = params.q?.trim() ?? "";
  const statusFilter = params.status?.trim() ?? "";
  const moduleFilter = params.module?.trim() ?? "";
  const siteFilter = params.site?.trim() ?? "";

  const incidentsQuery = supabase
    .from("incidents")
    .select(
      "id, title, description, severity, status, module_code, site_id, occurred_at, created_at, assigned_to",
    )
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  if (q) {
    incidentsQuery.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
  }

  if (statusFilter) {
    incidentsQuery.eq("status", statusFilter);
  }

  if (moduleFilter) {
    incidentsQuery.eq("module_code", moduleFilter);
  }

  if (siteFilter) {
    incidentsQuery.eq("site_id", siteFilter);
  }

  const [incidentsResponse, sitesResponse] = await Promise.all([
    incidentsQuery,
    supabase
      .from("sites")
      .select("id, code, name, status")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: true }),
  ]);

  if (incidentsResponse.error || sitesResponse.error) {
    redirect(
      `/auth/error?error=${encodeURIComponent(
        incidentsResponse.error?.message ||
          sitesResponse.error?.message ||
          "Impossible de charger les incidents.",
      )}`,
    );
  }

  const incidents = incidentsResponse.data ?? [];
  const sites = (sitesResponse.data ?? []) as SiteRow[];
  const sitesMap = new Map(sites.map((site) => [site.id, site]));
  const selectedIncidentId =
    params.id && incidents.some((incident) => incident.id === params.id)
      ? params.id
      : incidents[0]?.id;
  const selectedIncident =
    incidents.find((incident) => incident.id === selectedIncidentId) ?? null;

  const eventsResponse = selectedIncident
    ? await supabase
        .from("incident_events")
        .select("id, actor_id, event_type, payload, created_at")
        .eq("incident_id", selectedIncident.id)
        .order("created_at", { ascending: false })
      : { data: [], error: null };

  const operatorsResponse = selectedIncident
    ? await supabase
        .from("profiles")
        .select("id, full_name, team_code, role, site_id")
        .eq("organization_id", organizationId)
        .eq("role", "operator")
        .eq("team_code", selectedIncident.module_code)
        .order("full_name", { ascending: true })
    : { data: [], error: null };

  const membershipsResponse =
    (operatorsResponse.data ?? []).length > 0
      ? await supabase
          .from("site_memberships")
          .select("profile_id, site_id")
          .eq("organization_id", organizationId)
          .in(
            "profile_id",
            (operatorsResponse.data ?? []).map((profile) => profile.id),
          )
      : { data: [], error: null };

  if (eventsResponse.error || operatorsResponse.error || membershipsResponse.error) {
    redirect(
      `/auth/error?error=${encodeURIComponent(
        eventsResponse.error?.message ||
          operatorsResponse.error?.message ||
          membershipsResponse.error?.message ||
          "Impossible de charger le detail de l'incident.",
      )}`,
    );
  }

  const actorIds = Array.from(
    new Set(
      [
        ...(eventsResponse.data ?? []).map((event) => event.actor_id),
        selectedIncident?.assigned_to ?? null,
      ].filter(Boolean),
    ),
  ) as string[];

  const actorProfilesResponse =
    actorIds.length > 0
      ? await supabase.from("profiles").select("id, full_name").in("id", actorIds)
      : { data: [], error: null };

  if (actorProfilesResponse.error) {
    redirect(
      `/auth/error?error=${encodeURIComponent(
        actorProfilesResponse.error.message,
      )}`,
    );
  }

  const actorMap = new Map(
    (actorProfilesResponse.data ?? []).map((profile) => [profile.id, profile.full_name]),
  );
  const operatorMemberships = (membershipsResponse.data ?? []) as SiteMembershipRow[];
  const membershipMap = new Map<string, string[]>();

  for (const membership of operatorMemberships) {
    const currentSiteIds = membershipMap.get(membership.profile_id) ?? [];
    currentSiteIds.push(membership.site_id);
    membershipMap.set(membership.profile_id, currentSiteIds);
  }

  const operatorOptions = (operatorsResponse.data ?? []).map((profile) => {
    const linkedSiteIds = membershipMap.get(profile.id) ?? [];
    const isSameSite = selectedIncident?.site_id
      ? linkedSiteIds.includes(selectedIncident.site_id)
      : false;
    const primarySite = profile.site_id ? sitesMap.get(profile.site_id) : null;

    return {
      id: profile.id,
      fullName: profile.full_name || "Operateur",
      teamCode: formatModuleName(profile.team_code),
      siteLabel: primarySite
        ? `${primarySite.code} - ${primarySite.name}`
        : "Autre site",
      priority: isSameSite ? ("same_site" as const) : ("backup" as const),
    };
  });

  const filterParams = {
    q,
    status: statusFilter,
    module: moduleFilter,
    site: siteFilter,
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
      <section className="grid gap-6">
        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <Filter className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold text-primary">Module Incidents</h1>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Filtre, consulte et pilote les incidents reels de ton organisation.
          </p>

          <form className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="grid gap-2">
              <label htmlFor="q" className="text-sm font-medium text-primary">
                Recherche
              </label>
              <input
                id="q"
                name="q"
                defaultValue={q}
                placeholder="Titre ou description"
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="status" className="text-sm font-medium text-primary">
                Statut
              </label>
              <select
                id="status"
                name="status"
                defaultValue={statusFilter}
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Tous</option>
                <option value="new">Nouveau</option>
                <option value="acknowledged">Accuse</option>
                <option value="in_progress">En cours</option>
                <option value="resolved">Resolue</option>
                <option value="closed">Cloturee</option>
              </select>
            </div>
            <div className="grid gap-2">
              <label htmlFor="module" className="text-sm font-medium text-primary">
                Module
              </label>
              <select
                id="module"
                name="module"
                defaultValue={moduleFilter}
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Tous</option>
                <option value="security">Securite</option>
                <option value="transport">Transport</option>
                <option value="accreditation">Accreditation</option>
                <option value="protocol">Protocole</option>
                <option value="media">Medias</option>
                <option value="command">Commandement</option>
              </select>
            </div>
            <div className="grid gap-2">
              <label htmlFor="site" className="text-sm font-medium text-primary">
                Site
              </label>
              <select
                id="site"
                name="site"
                defaultValue={siteFilter}
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Tous</option>
                {sites.map((site) => (
                  <option key={site.id} value={site.id}>
                    {site.code} - {site.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-3 md:col-span-2 xl:col-span-4">
              <Button type="submit" className="rounded-full">
                Filtrer
              </Button>
              <Button asChild type="button" variant="outline" className="rounded-full">
                <Link href="/incidents">Reinitialiser</Link>
              </Button>
            </div>
          </form>
        </article>

        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <ListChecks className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Liste des incidents</h2>
          </div>

          <div className="mt-5 space-y-3">
            {incidents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-sm text-slate-500">
                Aucun incident ne correspond aux filtres actuels.
              </div>
            ) : (
              incidents.map((incident) => {
                const site = incident.site_id ? sitesMap.get(incident.site_id) : null;
                const href = buildIncidentLink(incident.id, filterParams);
                const isActive = incident.id === selectedIncidentId;

                return (
                  <Link
                    key={incident.id}
                    href={href}
                    className={[
                      "block rounded-2xl border p-4 transition-colors",
                      isActive
                        ? "border-primary/20 bg-primary/5"
                        : "border-slate-200/80 bg-slate-50/80 hover:border-primary/20 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={incidentTone(incident.severity, incident.status)}>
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
                        {incident.assigned_to ? (
                          <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
                            Assigne
                          </p>
                        ) : null}
                      </div>
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
                        {new Date(incident.occurred_at).toLocaleString("fr-FR")}
                      </p>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </article>
      </section>

      <section className="grid gap-6">
        <IncidentCreateForm
          sites={sites.map((site) => ({
            id: site.id,
            code: site.code,
            name: site.name,
          }))}
        />

        {selectedIncident ? (
          <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <MessageSquareText className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-bold text-primary">Detail incident</h2>
            </div>

            <div className="mt-5 space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={incidentTone(selectedIncident.severity, selectedIncident.status)}>
                    {formatSeverity(selectedIncident.severity)}
                  </Badge>
                  <Badge variant="secondary" className="border-0">
                    {formatStatus(selectedIncident.status)}
                  </Badge>
                  <Badge variant="outline" className="border-slate-200 bg-white">
                    {formatModuleName(selectedIncident.module_code)}
                  </Badge>
                </div>
                <h3 className="text-2xl font-bold text-primary">
                  {selectedIncident.title}
                </h3>
                <p className="text-sm leading-6 text-slate-600">
                  {selectedIncident.description || "Aucune description detaillee."}
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                    <p className="font-semibold text-primary">Site</p>
                    <p className="mt-2">
                      {selectedIncident.site_id && sitesMap.get(selectedIncident.site_id)
                        ? `${sitesMap.get(selectedIncident.site_id)?.code} - ${sitesMap.get(selectedIncident.site_id)?.name}`
                        : "Site non specifie"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                    <p className="font-semibold text-primary">Survenu le</p>
                    <p className="mt-2">
                      {new Date(selectedIncident.occurred_at).toLocaleString("fr-FR")}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                    <p className="font-semibold text-primary">Affectation</p>
                    <p className="mt-2">
                      {selectedIncident.assigned_to
                        ? actorMap.get(selectedIncident.assigned_to) || "Operateur"
                        : "Non assigne"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                    <p className="font-semibold text-primary">Departement</p>
                    <p className="mt-2">
                      {formatModuleName(selectedIncident.module_code)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <IncidentAssignmentForm
                  incidentId={selectedIncident.id}
                  currentAssignedTo={selectedIncident.assigned_to ?? null}
                  operators={operatorOptions}
                  siteLabel={
                    selectedIncident.site_id && sitesMap.get(selectedIncident.site_id)
                      ? `${sitesMap.get(selectedIncident.site_id)?.code} - ${sitesMap.get(selectedIncident.site_id)?.name}`
                      : "ce site"
                  }
                  moduleLabel={formatModuleName(selectedIncident.module_code)}
                />
                <IncidentStatusForm
                  incidentId={selectedIncident.id}
                  currentStatus={selectedIncident.status}
                />
                <IncidentCommentForm incidentId={selectedIncident.id} />
              </div>

              <div className="space-y-3">
                <h4 className="text-base font-bold text-primary">
                  Journal d&apos;activite
                </h4>
                {eventsResponse.data.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-sm text-slate-500">
                    Aucun evenement journalise pour cet incident.
                  </div>
                ) : (
                  eventsResponse.data.map((event) => (
                    <div
                      key={event.id}
                      className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="border-slate-200 bg-white">
                            {formatEventType(event.event_type)}
                          </Badge>
                          <span className="text-sm font-medium text-primary">
                            {event.actor_id
                              ? actorMap.get(event.actor_id) || "Utilisateur"
                              : "Systeme"}
                          </span>
                        </div>
                        <span className="text-xs uppercase tracking-[0.18em] text-slate-400">
                          {new Date(event.created_at).toLocaleString("fr-FR")}
                        </span>
                      </div>
                      <div className="mt-3 text-sm leading-6 text-slate-600">
                        {event.event_type === "commented" ? (
                          <p>{String(event.payload?.comment ?? "Commentaire vide")}</p>
                        ) : event.event_type === "status_changed" ? (
                          <p>
                            Statut passe de{" "}
                            <strong>{formatStatus(String(event.payload?.from ?? ""))}</strong>{" "}
                            a{" "}
                            <strong>{formatStatus(String(event.payload?.to ?? ""))}</strong>.
                          </p>
                        ) : (
                          <pre className="overflow-auto rounded-xl bg-white p-3 text-xs text-slate-500">
                            {JSON.stringify(event.payload, null, 2)}
                          </pre>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </article>
        ) : (
          <article className="rounded-[28px] border border-amber-200 bg-amber-50/90 p-6 shadow-sm">
            <div className="flex items-center gap-3 text-amber-900">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-xl font-bold">Aucun incident selectionne</h2>
            </div>
            <p className="mt-3 text-sm leading-6 text-amber-900/85">
              Cree d&apos;abord un incident ou selectionne-en un depuis la liste
              pour afficher son detail et le piloter.
            </p>
          </article>
        )}
      </section>
    </div>
  );
}
