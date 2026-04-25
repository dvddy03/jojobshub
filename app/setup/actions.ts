"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export type SetupState = {
  error?: string;
};

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function randomSuffix() {
  return Math.random().toString(36).slice(2, 8);
}

export async function completeSetup(
  _prevState: SetupState,
  formData: FormData,
): Promise<SetupState> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Session invalide. Reconnecte-toi puis recommence." };
  }

  const fullName = String(formData.get("fullName") ?? "").trim();
  const organizationName = String(formData.get("organizationName") ?? "").trim();
  const activeEventName = String(formData.get("activeEventName") ?? "").trim();
  const primarySiteName = String(formData.get("primarySiteName") ?? "").trim();

  if (!fullName || !organizationName || !primarySiteName) {
    return { error: "Merci de remplir les champs obligatoires." };
  }

  const admin = createAdminClient();

  const { data: existingProfile, error: existingProfileError } = await admin
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (existingProfileError) {
    return { error: existingProfileError.message };
  }

  if (existingProfile) {
    redirect("/protected");
  }

  const baseSlug = slugify(organizationName) || "joj-ops-hub";
  const organizationSlug = `${baseSlug}-${randomSuffix()}`;

  const { data: organization, error: organizationError } = await admin
    .from("organizations")
    .insert({
      name: organizationName,
      slug: organizationSlug,
      active_event_name: activeEventName || null,
    })
    .select("id")
    .single();

  if (organizationError || !organization) {
    return {
      error:
        organizationError?.message ||
        "Impossible de creer l'organisation pour le moment.",
    };
  }

  const { data: site, error: siteError } = await admin
    .from("sites")
    .insert({
      organization_id: organization.id,
      code: "HQ",
      name: primarySiteName,
      city: "Dakar",
    })
    .select("id")
    .single();

  if (siteError || !site) {
    return {
      error:
        siteError?.message ||
        "L'organisation a ete creee, mais le site principal a echoue.",
    };
  }

  const eventSlug = `${baseSlug}-event`;

  const { data: event, error: eventError } = await admin
    .from("events")
    .insert({
      organization_id: organization.id,
      name: activeEventName || `${organizationName} - evenement principal`,
      slug: eventSlug,
      status: "active",
      created_by: user.id,
    })
    .select("id")
    .single();

  if (eventError || !event) {
    return {
      error:
        eventError?.message ||
        "L'organisation a ete creee, mais l'evenement initial a echoue.",
    };
  }

  const { error: eventSiteError } = await admin.from("event_sites").insert({
    organization_id: organization.id,
    event_id: event.id,
    site_id: site.id,
    is_primary: true,
  });

  if (eventSiteError) {
    return {
      error:
        eventSiteError.message ||
        "L'evenement existe, mais le rattachement au site a echoue.",
    };
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .insert({
      id: user.id,
      organization_id: organization.id,
      full_name: fullName,
      role: "admin",
      team_code: "command",
      site_id: site.id,
    })
    .select("id")
    .single();

  if (profileError || !profile) {
    return {
      error:
        profileError?.message ||
        "Le profil n'a pas pu etre finalise. Contacte le support.",
    };
  }

  const { error: siteMembershipError } = await admin
    .from("site_memberships")
    .insert({
      organization_id: organization.id,
      site_id: site.id,
      profile_id: profile.id,
      role: "admin",
    });

  if (siteMembershipError) {
    return {
      error:
        siteMembershipError.message ||
        "Le profil a ete cree, mais l'affectation au site a echoue.",
    };
  }

  const { error: defaultRuleError } = await admin.from("alert_rules").insert({
    organization_id: organization.id,
    name: "Escalade securite vers commandement",
    source_module: "security",
    target_module: "command",
    trigger_severity: "high",
    enabled: true,
  });

  if (defaultRuleError) {
    return {
      error:
        defaultRuleError.message ||
        "L'espace a ete cree, mais la regle d'alerte par defaut a echoue.",
    };
  }

  redirect("/protected");
}
