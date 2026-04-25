import { TaskCreateForm } from "@/components/task-create-form";
import { TaskStatusForm } from "@/components/task-status-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { ClipboardList, Filter, Link2, ListTodo } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

type SearchParams = Promise<{
  id?: string;
  q?: string;
  status?: string;
  priority?: string;
  site?: string;
  department?: string;
}>;

type SiteRow = {
  id: string;
  code: string;
  name: string;
};

type IncidentRow = {
  id: string;
  title: string;
  module_code: string;
  site_id: string | null;
  status: string;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
  role: string;
  team_code: string;
  site_id: string | null;
};

function formatDepartment(value: string) {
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

function formatPriority(value: string) {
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
    todo: "A faire",
    in_progress: "En cours",
    blocked: "Bloquee",
    done: "Terminee",
  };

  return labels[value] ?? value;
}

function taskPriorityTone(priority: string) {
  if (priority === "critical") {
    return "bg-red-100 text-red-700";
  }

  if (priority === "high") {
    return "bg-amber-100 text-amber-800";
  }

  if (priority === "medium") {
    return "bg-sky-100 text-sky-800";
  }

  return "bg-slate-100 text-slate-700";
}

function taskStatusTone(status: string) {
  if (status === "done") {
    return "bg-emerald-100 text-emerald-800";
  }

  if (status === "blocked") {
    return "bg-red-100 text-red-700";
  }

  if (status === "in_progress") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-slate-100 text-slate-700";
}

function buildTaskLink(
  baseId: string,
  params: {
    q: string;
    status: string;
    priority: string;
    site: string;
    department: string;
  },
) {
  const search = new URLSearchParams();

  if (baseId) search.set("id", baseId);
  if (params.q) search.set("q", params.q);
  if (params.status) search.set("status", params.status);
  if (params.priority) search.set("priority", params.priority);
  if (params.site) search.set("site", params.site);
  if (params.department) search.set("department", params.department);

  const query = search.toString();
  return query ? `/tasks?${query}` : "/tasks";
}

export default async function TasksPage({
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

  const currentProfileResponse = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (currentProfileResponse.error) {
    redirect(
      `/auth/error?error=${encodeURIComponent(
        currentProfileResponse.error.message,
      )}`,
    );
  }

  if (!currentProfileResponse.data) {
    redirect("/setup");
  }

  const organizationId = currentProfileResponse.data.organization_id;
  const currentRole = currentProfileResponse.data.role;
  const q = params.q?.trim() ?? "";
  const statusFilter = params.status?.trim() ?? "";
  const priorityFilter = params.priority?.trim() ?? "";
  const siteFilter = params.site?.trim() ?? "";
  const departmentFilter = params.department?.trim() ?? "";

  const tasksQuery = supabase
    .from("tasks")
    .select(
      "id, title, description, department_code, priority, status, site_id, incident_id, assigned_to, due_at, created_at",
    )
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: false });

  if (q) {
    tasksQuery.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
  }

  if (statusFilter) {
    tasksQuery.eq("status", statusFilter);
  }

  if (priorityFilter) {
    tasksQuery.eq("priority", priorityFilter);
  }

  if (siteFilter) {
    tasksQuery.eq("site_id", siteFilter);
  }

  if (departmentFilter) {
    tasksQuery.eq("department_code", departmentFilter);
  }

  if (currentRole === "operator") {
    tasksQuery.eq("assigned_to", data.user.id);
  }

  const [tasksResponse, sitesResponse, profilesResponse, incidentsResponse] =
    await Promise.all([
      tasksQuery,
      supabase
        .from("sites")
        .select("id, code, name")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: true }),
      supabase
        .from("profiles")
        .select("id, full_name, role, team_code, site_id")
        .eq("organization_id", organizationId)
        .order("full_name", { ascending: true }),
      supabase
        .from("incidents")
        .select("id, title, module_code, site_id, status")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false }),
    ]);

  const failingResponse = [
    tasksResponse,
    sitesResponse,
    profilesResponse,
    incidentsResponse,
  ].find((response) => response.error);

  if (failingResponse?.error) {
    redirect(
      `/auth/error?error=${encodeURIComponent(failingResponse.error.message)}`,
    );
  }

  const tasks = tasksResponse.data ?? [];
  const sites = (sitesResponse.data ?? []) as SiteRow[];
  const profiles = (profilesResponse.data ?? []) as ProfileRow[];
  const incidents = (incidentsResponse.data ?? []) as IncidentRow[];

  const sitesMap = new Map(sites.map((site) => [site.id, site]));
  const profilesMap = new Map(profiles.map((profile) => [profile.id, profile]));
  const incidentsMap = new Map(incidents.map((incident) => [incident.id, incident]));

  const selectedTaskId =
    params.id && tasks.some((task) => task.id === params.id)
      ? params.id
      : tasks[0]?.id;
  const selectedTask =
    tasks.find((task) => task.id === selectedTaskId) ?? null;

  const operatorOptions = profiles
    .filter((profile) => profile.role === "operator")
    .map((profile) => ({
      id: profile.id,
      fullName: profile.full_name || "Operateur",
      teamCode: profile.team_code,
      siteLabel: profile.site_id
        ? `${sitesMap.get(profile.site_id)?.code ?? "SITE"} - ${sitesMap.get(profile.site_id)?.name ?? ""}`.trim()
        : "Site non precise",
    }));

  const filterParams = {
    q,
    status: statusFilter,
    priority: priorityFilter,
    site: siteFilter,
    department: departmentFilter,
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
      <section className="grid gap-6">
        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <Filter className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold text-primary">Module Tasks</h1>
          </div>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Cree, filtre et pilote les taches operationnelles de ton organisation.
          </p>

          <form className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <div className="grid gap-2 xl:col-span-2">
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
                <option value="todo">A faire</option>
                <option value="in_progress">En cours</option>
                <option value="blocked">Bloquee</option>
                <option value="done">Terminee</option>
              </select>
            </div>
            <div className="grid gap-2">
              <label htmlFor="priority" className="text-sm font-medium text-primary">
                Priorite
              </label>
              <select
                id="priority"
                name="priority"
                defaultValue={priorityFilter}
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Toutes</option>
                <option value="low">Faible</option>
                <option value="medium">Moyenne</option>
                <option value="high">Elevee</option>
                <option value="critical">Critique</option>
              </select>
            </div>
            <div className="grid gap-2">
              <label htmlFor="department" className="text-sm font-medium text-primary">
                Departement
              </label>
              <select
                id="department"
                name="department"
                defaultValue={departmentFilter}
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
            <div className="flex flex-wrap gap-3 md:col-span-2 xl:col-span-5">
              <Button type="submit" className="rounded-full">
                Filtrer
              </Button>
              <Button asChild type="button" variant="outline" className="rounded-full">
                <Link href="/tasks">Reinitialiser</Link>
              </Button>
            </div>
          </form>
        </article>

        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <ListTodo className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Liste des taches</h2>
          </div>

          <div className="mt-5 space-y-3">
            {tasks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-sm text-slate-500">
                Aucune tache ne correspond aux filtres actuels.
              </div>
            ) : (
              tasks.map((task) => {
                const site = task.site_id ? sitesMap.get(task.site_id) : null;
                const assignee = task.assigned_to
                  ? profilesMap.get(task.assigned_to)
                  : null;
                const href = buildTaskLink(task.id, filterParams);
                const isActive = task.id === selectedTaskId;

                return (
                  <Link
                    key={task.id}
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
                          <Badge className={taskPriorityTone(task.priority)}>
                            {formatPriority(task.priority)}
                          </Badge>
                          <Badge className={taskStatusTone(task.status)}>
                            {formatStatus(task.status)}
                          </Badge>
                          <Badge variant="outline" className="border-slate-200 bg-white">
                            {formatDepartment(task.department_code)}
                          </Badge>
                        </div>
                        <h3 className="text-base font-semibold text-primary">
                          {task.title}
                        </h3>
                        <p className="text-sm text-slate-600">
                          {site ? `${site.code} - ${site.name}` : "Site non specifie"}
                        </p>
                        <p className="text-sm text-slate-500">
                          {assignee?.full_name
                            ? `Assignee a ${assignee.full_name}`
                            : "Aucun operateur assigne"}
                        </p>
                      </div>
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">
                        {new Date(task.created_at).toLocaleDateString("fr-FR")}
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
        {["admin", "manager"].includes(currentRole) ? (
          <TaskCreateForm
            sites={sites.map((site) => ({
              id: site.id,
              code: site.code,
              name: site.name,
            }))}
            incidents={incidents.map((incident) => ({
              id: incident.id,
              title: incident.title,
              moduleCode: incident.module_code,
              siteId: incident.site_id,
              status: incident.status,
            }))}
            operators={operatorOptions}
          />
        ) : null}

        {selectedTask ? (
          <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <ClipboardList className="h-5 w-5 text-primary" />
              <h2 className="text-xl font-bold text-primary">Detail tache</h2>
            </div>

            <div className="mt-5 space-y-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={taskPriorityTone(selectedTask.priority)}>
                    {formatPriority(selectedTask.priority)}
                  </Badge>
                  <Badge className={taskStatusTone(selectedTask.status)}>
                    {formatStatus(selectedTask.status)}
                  </Badge>
                  <Badge variant="outline" className="border-slate-200 bg-white">
                    {formatDepartment(selectedTask.department_code)}
                  </Badge>
                </div>
                <h3 className="text-2xl font-bold text-primary">
                  {selectedTask.title}
                </h3>
                <p className="text-sm leading-6 text-slate-600">
                  {selectedTask.description || "Aucune description detaillee."}
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                  <p className="font-semibold text-primary">Operateur assigne</p>
                  <p className="mt-2">
                    {selectedTask.assigned_to
                      ? profilesMap.get(selectedTask.assigned_to)?.full_name ||
                        "Operateur"
                      : "Non assigne"}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                  <p className="font-semibold text-primary">Echeance</p>
                  <p className="mt-2">
                    {selectedTask.due_at
                      ? new Date(selectedTask.due_at).toLocaleString("fr-FR")
                      : "Non definie"}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                  <p className="font-semibold text-primary">Site</p>
                  <p className="mt-2">
                    {selectedTask.site_id && sitesMap.get(selectedTask.site_id)
                      ? `${sitesMap.get(selectedTask.site_id)?.code} - ${sitesMap.get(selectedTask.site_id)?.name}`
                      : "Site non specifie"}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
                  <p className="font-semibold text-primary">Incident lie</p>
                  <div className="mt-2">
                    {selectedTask.incident_id &&
                    incidentsMap.get(selectedTask.incident_id) ? (
                      <Link
                        href={`/incidents?id=${selectedTask.incident_id}`}
                        className="inline-flex items-center gap-2 font-medium text-primary underline-offset-4 hover:underline"
                      >
                        <Link2 className="h-4 w-4" />
                        {incidentsMap.get(selectedTask.incident_id)?.title}
                      </Link>
                    ) : (
                      <span>Aucun incident lie</span>
                    )}
                  </div>
                </div>
              </div>

              <TaskStatusForm
                taskId={selectedTask.id}
                currentStatus={selectedTask.status}
              />
            </div>
          </article>
        ) : (
          <article className="rounded-[28px] border border-dashed border-slate-200 bg-white/80 p-6 shadow-sm">
            <h2 className="text-xl font-bold text-primary">Aucune tache selectionnee</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Cree d&apos;abord une tache ou selectionne-en une depuis la liste
              pour afficher son detail.
            </p>
          </article>
        )}
      </section>
    </div>
  );
}
