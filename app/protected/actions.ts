"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type CreateIncidentState = {
  error?: string;
  success?: string;
};

export async function createIncidentAction(
  _prevState: CreateIncidentState,
  formData: FormData,
): Promise<CreateIncidentState> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { error: "Session invalide. Reconnecte-toi puis recommence." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const moduleCode = String(formData.get("moduleCode") ?? "").trim();
  const severity = String(formData.get("severity") ?? "").trim();
  const siteId = String(formData.get("siteId") ?? "").trim();

  if (!title || !moduleCode || !severity || !siteId) {
    return { error: "Merci de remplir tous les champs obligatoires." };
  }

  const profileResponse = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileResponse.error || !profileResponse.data) {
    return {
      error:
        profileResponse.error?.message ||
        "Profil introuvable pour ce compte utilisateur.",
    };
  }

  const organizationId = profileResponse.data.organization_id;
  const activeEventResponse = await supabase
    .from("events")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (activeEventResponse.error) {
    return {
      error:
        activeEventResponse.error.message ||
        "Impossible de recuperer l'evenement actif.",
    };
  }

  const siteResponse = await supabase
    .from("sites")
    .select("id")
    .eq("id", siteId)
    .eq("organization_id", organizationId)
    .maybeSingle();

  if (siteResponse.error || !siteResponse.data) {
    return { error: "Le site selectionne est introuvable dans ton organisation." };
  }

  const incidentResponse = await supabase
    .from("incidents")
    .insert({
      organization_id: organizationId,
      event_id: activeEventResponse.data?.id ?? null,
      site_id: siteId,
      reported_by: user.id,
      module_code: moduleCode,
      severity,
      title,
      description: description || null,
      source_channel: "web",
      status: "new",
    })
    .select("id")
    .single();

  if (incidentResponse.error || !incidentResponse.data) {
    return {
      error:
        incidentResponse.error?.message ||
        "Impossible de creer l'incident pour le moment.",
    };
  }

  const eventResponse = await supabase.from("incident_events").insert({
    incident_id: incidentResponse.data.id,
    organization_id: organizationId,
    actor_id: user.id,
    event_type: "created",
    payload: {
      title,
      severity,
      module_code: moduleCode,
      source_channel: "web",
    },
  });

  if (eventResponse.error) {
    return {
      error:
        eventResponse.error.message ||
        "L'incident a ete cree, mais pas son journal d'evenement.",
    };
  }

  revalidatePath("/protected");
  revalidatePath("/incidents");

  return { success: "Incident cree avec succes." };
}
