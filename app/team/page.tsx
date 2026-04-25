import { TeamMemberCreateForm } from "@/components/team-member-create-form";
import { TeamSiteMembershipForm } from "@/components/team-site-membership-form";
import { Badge } from "@/components/ui/badge";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ShieldCheck, UserPlus2, UsersRound } from "lucide-react";
import { redirect } from "next/navigation";

type SiteRow = {
  id: string;
  code: string;
  name: string;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
  role: string;
  team_code: string;
  site_id: string | null;
  created_at: string;
};

type MembershipRow = {
  profile_id: string;
  site_id: string;
};

function formatRole(value: string) {
  const labels: Record<string, string> = {
    admin: "Admin",
    manager: "Manager",
    operator: "Operateur",
  };

  return labels[value] ?? value;
}

function formatTeam(value: string) {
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

function roleTone(value: string) {
  if (value === "admin") {
    return "bg-primary/10 text-primary";
  }

  if (value === "manager") {
    return "bg-amber-100 text-amber-800";
  }

  return "bg-emerald-100 text-emerald-800";
}

export default async function TeamPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/auth/login");
  }

  const currentProfileResponse = await supabase
    .from("profiles")
    .select("organization_id, role, full_name")
    .eq("id", user.id)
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

  if (currentProfileResponse.data.role !== "admin") {
    redirect("/protected");
  }

  const organizationId = currentProfileResponse.data.organization_id;
  const admin = createAdminClient();

  const [organizationResponse, sitesResponse, profilesResponse, membershipsResponse, usersResponse] =
    await Promise.all([
      supabase
        .from("organizations")
        .select("name, active_event_name")
        .eq("id", organizationId)
        .maybeSingle(),
      supabase
        .from("sites")
        .select("id, code, name")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: true }),
      supabase
        .from("profiles")
        .select("id, full_name, role, team_code, site_id, created_at")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false }),
      supabase
        .from("site_memberships")
        .select("profile_id, site_id")
        .eq("organization_id", organizationId),
      admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      }),
    ]);

  const failingResponse = [
    organizationResponse,
    sitesResponse,
    profilesResponse,
    membershipsResponse,
  ].find((response) => response.error);

  if (failingResponse?.error || usersResponse.error) {
    redirect(
      `/auth/error?error=${encodeURIComponent(
        failingResponse?.error?.message ||
          usersResponse.error?.message ||
          "Impossible de charger l'equipe.",
      )}`,
    );
  }

  const organizationName = organizationResponse.data?.name ?? "Organisation";
  const activeEventName =
    organizationResponse.data?.active_event_name ?? "Evenement actif";
  const sites = (sitesResponse.data ?? []) as SiteRow[];
  const profiles = (profilesResponse.data ?? []) as ProfileRow[];
  const memberships = (membershipsResponse.data ?? []) as MembershipRow[];
  const users = usersResponse.data.users;

  const emailMap = new Map(users.map((member) => [member.id, member.email ?? ""]));
  const sitesMap = new Map(sites.map((site) => [site.id, site]));
  const membershipMap = new Map<string, SiteRow[]>();

  for (const membership of memberships) {
    const site = sitesMap.get(membership.site_id);

    if (!site) {
      continue;
    }

    const currentSites = membershipMap.get(membership.profile_id) ?? [];
    currentSites.push(site);
    membershipMap.set(membership.profile_id, currentSites);
  }

  const managersCount = profiles.filter((profile) => profile.role === "manager").length;
  const operatorsCount = profiles.filter((profile) => profile.role === "operator").length;

  return (
    <div className="grid gap-6">
      <section className="rounded-[32px] border border-primary/10 bg-gradient-to-br from-primary to-sky-800 p-6 text-primary-foreground shadow-[0_35px_90px_-50px_rgba(22,53,92,0.9)] sm:p-8">
        <p className="text-xs uppercase tracking-[0.24em] text-primary-foreground/70">
          Administration equipe
        </p>
        <h1 className="mt-3 text-3xl font-black sm:text-4xl">
          Gerer les managers et les operateurs
        </h1>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-primary-foreground/85 sm:text-base">
          Depuis cet ecran, l&apos;admin cree de vrais comptes rattaches a
          l&apos;organisation, au departement et au site concernes.
        </p>
        <div className="mt-5 flex flex-wrap gap-3 text-xs uppercase tracking-[0.2em] text-primary-foreground/75">
          <span>{currentProfileResponse.data.full_name ?? "Admin"}</span>
          <span>{organizationName}</span>
          <span>{activeEventName}</span>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <article className="rounded-[24px] border border-white/80 bg-white/90 p-5 shadow-sm">
          <p className="text-sm text-slate-500">Sites actifs</p>
          <p className="mt-3 text-3xl font-black text-primary">
            {String(sites.length).padStart(2, "0")}
          </p>
          <p className="mt-3 text-xs uppercase tracking-[0.18em] text-slate-400">
            Rattachement disponible pour l&apos;equipe
          </p>
        </article>
        <article className="rounded-[24px] border border-white/80 bg-white/90 p-5 shadow-sm">
          <p className="text-sm text-slate-500">Managers</p>
          <p className="mt-3 text-3xl font-black text-primary">
            {String(managersCount).padStart(2, "0")}
          </p>
          <p className="mt-3 text-xs uppercase tracking-[0.18em] text-slate-400">
            Chefs de departement actifs
          </p>
        </article>
        <article className="rounded-[24px] border border-white/80 bg-white/90 p-5 shadow-sm">
          <p className="text-sm text-slate-500">Operateurs</p>
          <p className="mt-3 text-3xl font-black text-primary">
            {String(operatorsCount).padStart(2, "0")}
          </p>
          <p className="mt-3 text-xs uppercase tracking-[0.18em] text-slate-400">
            Comptes terrain mobilisables
          </p>
        </article>
      </section>

      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <TeamMemberCreateForm
          sites={sites.map((site) => ({
            id: site.id,
            code: site.code,
            name: site.name,
          }))}
        />

        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <UsersRound className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Equipe actuelle</h2>
          </div>

          <div className="mt-5 space-y-3">
            {profiles.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-sm text-slate-500">
                Aucun membre rattache a l&apos;organisation pour le moment.
              </div>
            ) : (
              profiles.map((profile) => {
                const primarySite = profile.site_id
                  ? sitesMap.get(profile.site_id)
                  : null;
                const linkedSites = membershipMap.get(profile.id) ?? [];

                return (
                  <div
                    key={profile.id}
                    className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={roleTone(profile.role)}>
                            {formatRole(profile.role)}
                          </Badge>
                          <Badge variant="outline" className="border-slate-200 bg-white">
                            {formatTeam(profile.team_code)}
                          </Badge>
                        </div>
                        <h3 className="text-base font-semibold text-primary">
                          {profile.full_name ?? "Utilisateur sans nom"}
                        </h3>
                        <p className="text-sm text-slate-600">
                          {emailMap.get(profile.id) || "Email non disponible"}
                        </p>
                      </div>

                      <div className="text-xs uppercase tracking-[0.18em] text-slate-400">
                        {new Date(profile.created_at).toLocaleDateString("fr-FR")}
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      <div className="rounded-2xl bg-white p-4 text-sm text-slate-600">
                        <p className="font-semibold text-primary">Site principal</p>
                        <p className="mt-2">
                          {primarySite
                            ? `${primarySite.code} - ${primarySite.name}`
                            : "Non defini"}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white p-4 text-sm text-slate-600">
                        <p className="font-semibold text-primary">Sites lies</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {linkedSites.length > 0 ? (
                            linkedSites.map((site) => (
                              <Badge
                                key={`${profile.id}-${site.id}`}
                                variant="secondary"
                                className="border-0"
                              >
                                {site.code}
                              </Badge>
                            ))
                          ) : (
                            <span>Aucun site lie</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <TeamSiteMembershipForm
                        profileId={profile.id}
                        availableSites={sites
                          .filter(
                            (site) =>
                              !linkedSites.some((linkedSite) => linkedSite.id === site.id),
                          )
                          .map((site) => ({
                            id: site.id,
                            code: site.code,
                            name: site.name,
                          }))}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </article>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Regle simple retenue</h2>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-600">
            Pour garder l&apos;outil simple, chaque membre cree ici recoit un
            role principal, un departement principal et un site principal. On
            peut maintenant lui ajouter d&apos;autres sites si besoin, sans
            casser la base actuelle.
          </p>
        </article>

        <article className="rounded-[28px] border border-white/80 bg-white/90 p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <UserPlus2 className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-primary">Utilisation conseillee</h2>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-600">
            Cree d&apos;abord les managers par departement, puis les operateurs
            de terrain. Ensuite, les incidents pourront etre assignes a un
            operateur du bon departement directement depuis l&apos;ecran
            `Incidents`.
          </p>
        </article>
      </section>
    </div>
  );
}
