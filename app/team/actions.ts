"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type TeamMemberActionState = {
  error?: string;
  success?: string;
};

const allowedRoles = new Set(["manager", "operator"]);
const allowedTeams = new Set([
  "security",
  "transport",
  "accreditation",
  "protocol",
  "media",
  "command",
]);

async function getAdminContext() {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Session invalide. Reconnecte-toi puis recommence." };
  }

  const profileResponse = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileResponse.error || !profileResponse.data) {
    return {
      error:
        profileResponse.error?.message ||
        "Profil utilisateur introuvable dans l'organisation.",
    };
  }

  if (profileResponse.data.role !== "admin") {
    return {
      error: "Seul un admin peut creer de nouveaux comptes d'equipe.",
    };
  }

  return {
    supabase,
    user,
    profile: profileResponse.data,
  };
}

export async function createTeamMemberAction(
  _prevState: TeamMemberActionState,
  formData: FormData,
): Promise<TeamMemberActionState> {
  const context = await getAdminContext();

  if ("error" in context) {
    return { error: context.error };
  }

  const fullName = String(formData.get("fullName") ?? "").trim();
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "").trim();
  const role = String(formData.get("role") ?? "").trim();
  const teamCode = String(formData.get("teamCode") ?? "").trim();
  const siteId = String(formData.get("siteId") ?? "").trim();

  if (!fullName || !email || !password || !role || !teamCode || !siteId) {
    return { error: "Merci de remplir tous les champs du formulaire." };
  }

  if (!allowedRoles.has(role)) {
    return { error: "Le role choisi n'est pas autorise." };
  }

  if (!allowedTeams.has(teamCode)) {
    return { error: "Le departement choisi n'est pas reconnu." };
  }

  if (password.length < 8) {
    return {
      error: "Le mot de passe temporaire doit contenir au moins 8 caracteres.",
    };
  }

  const siteResponse = await context.supabase
    .from("sites")
    .select("id, code, name")
    .eq("id", siteId)
    .eq("organization_id", context.profile.organization_id)
    .maybeSingle();

  if (siteResponse.error || !siteResponse.data) {
    return {
      error:
        siteResponse.error?.message ||
        "Le site selectionne est introuvable dans l'organisation.",
    };
  }

  const admin = createAdminClient();
  const createUserResponse = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName,
    },
  });

  if (createUserResponse.error || !createUserResponse.data.user) {
    return {
      error:
        createUserResponse.error?.message ||
        "Impossible de creer le compte utilisateur.",
    };
  }

  const createdUser = createUserResponse.data.user;

  const profileInsertResponse = await admin.from("profiles").insert({
    id: createdUser.id,
    organization_id: context.profile.organization_id,
    full_name: fullName,
    role,
    team_code: teamCode,
    site_id: siteId,
  });

  if (profileInsertResponse.error) {
    await admin.auth.admin.deleteUser(createdUser.id);

    return {
      error:
        profileInsertResponse.error.message ||
        "Le compte existe, mais le profil n'a pas pu etre cree.",
    };
  }

  const membershipInsertResponse = await admin.from("site_memberships").insert({
    organization_id: context.profile.organization_id,
    site_id: siteId,
    profile_id: createdUser.id,
    role,
  });

  if (membershipInsertResponse.error) {
    await admin.auth.admin.deleteUser(createdUser.id);

    return {
      error:
        membershipInsertResponse.error.message ||
        "Le compte existe, mais l'affectation au site a echoue.",
    };
  }

  revalidatePath("/protected");
  revalidatePath("/incidents");
  revalidatePath("/team");

  return {
    success: `Compte cree pour ${fullName}. L'utilisateur peut se connecter avec ${email}.`,
  };
}

export async function addSiteMembershipAction(
  _prevState: TeamMemberActionState,
  formData: FormData,
): Promise<TeamMemberActionState> {
  const context = await getAdminContext();

  if ("error" in context) {
    return { error: context.error };
  }

  const profileId = String(formData.get("profileId") ?? "").trim();
  const siteId = String(formData.get("siteId") ?? "").trim();

  if (!profileId || !siteId) {
    return { error: "Profil ou site manquant pour le rattachement." };
  }

  const profileResponse = await context.supabase
    .from("profiles")
    .select("id, role, organization_id")
    .eq("id", profileId)
    .eq("organization_id", context.profile.organization_id)
    .maybeSingle();

  if (profileResponse.error || !profileResponse.data) {
    return {
      error:
        profileResponse.error?.message ||
        "Le membre selectionne est introuvable dans l'organisation.",
    };
  }

  const siteResponse = await context.supabase
    .from("sites")
    .select("id")
    .eq("id", siteId)
    .eq("organization_id", context.profile.organization_id)
    .maybeSingle();

  if (siteResponse.error || !siteResponse.data) {
    return {
      error:
        siteResponse.error?.message ||
        "Le site selectionne est introuvable dans l'organisation.",
    };
  }

  const admin = createAdminClient();
  const insertResponse = await admin.from("site_memberships").upsert(
    {
      organization_id: context.profile.organization_id,
      site_id: siteId,
      profile_id: profileId,
      role: profileResponse.data.role,
    },
    {
      onConflict: "site_id,profile_id",
      ignoreDuplicates: true,
    },
  );

  if (insertResponse.error) {
    return {
      error:
        insertResponse.error.message ||
        "Impossible d'ajouter ce rattachement de site.",
    };
  }

  revalidatePath("/team");
  revalidatePath("/incidents");
  revalidatePath("/protected");

  return { success: "Rattachement au site ajoute." };
}
