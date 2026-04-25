"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type IncidentActionState = {
  error?: string;
  success?: string;
};

async function getCurrentContext() {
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

  return {
    supabase,
    user,
    profile: profileResponse.data,
  };
}

export async function updateIncidentStatusAction(
  _prevState: IncidentActionState,
  formData: FormData,
): Promise<IncidentActionState> {
  const context = await getCurrentContext();

  if ("error" in context) {
    return { error: context.error };
  }

  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const nextStatus = String(formData.get("status") ?? "").trim();

  if (!incidentId || !nextStatus) {
    return { error: "Incident ou statut manquant." };
  }

  const incidentResponse = await context.supabase
    .from("incidents")
    .select("id, organization_id, status, title")
    .eq("id", incidentId)
    .eq("organization_id", context.profile.organization_id)
    .maybeSingle();

  if (incidentResponse.error || !incidentResponse.data) {
    return {
      error:
        incidentResponse.error?.message ||
        "Incident introuvable dans ton organisation.",
    };
  }

  const currentStatus = incidentResponse.data.status;

  if (currentStatus === nextStatus) {
    return { success: "Le statut etait deja a jour." };
  }

  const updateResponse = await context.supabase
    .from("incidents")
    .update({ status: nextStatus })
    .eq("id", incidentId)
    .eq("organization_id", context.profile.organization_id);

  if (updateResponse.error) {
    return {
      error:
        updateResponse.error.message ||
        "Impossible de mettre a jour le statut.",
    };
  }

  const eventResponse = await context.supabase.from("incident_events").insert({
    incident_id: incidentId,
    organization_id: context.profile.organization_id,
    actor_id: context.user.id,
    event_type: "status_changed",
    payload: {
      from: currentStatus,
      to: nextStatus,
      title: incidentResponse.data.title,
    },
  });

  if (eventResponse.error) {
    return {
      error:
        eventResponse.error.message ||
        "Statut mis a jour, mais journal non enregistre.",
    };
  }

  revalidatePath("/protected");
  revalidatePath("/incidents");

  return { success: "Statut mis a jour." };
}

export async function addIncidentCommentAction(
  _prevState: IncidentActionState,
  formData: FormData,
): Promise<IncidentActionState> {
  const context = await getCurrentContext();

  if ("error" in context) {
    return { error: context.error };
  }

  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const comment = String(formData.get("comment") ?? "").trim();

  if (!incidentId || !comment) {
    return { error: "Le commentaire ne peut pas etre vide." };
  }

  const incidentResponse = await context.supabase
    .from("incidents")
    .select("id, organization_id")
    .eq("id", incidentId)
    .eq("organization_id", context.profile.organization_id)
    .maybeSingle();

  if (incidentResponse.error || !incidentResponse.data) {
    return {
      error:
        incidentResponse.error?.message ||
        "Incident introuvable pour l'ajout du commentaire.",
    };
  }

  const eventResponse = await context.supabase.from("incident_events").insert({
    incident_id: incidentId,
    organization_id: context.profile.organization_id,
    actor_id: context.user.id,
    event_type: "commented",
    payload: {
      comment,
    },
  });

  if (eventResponse.error) {
    return {
      error:
        eventResponse.error.message ||
        "Impossible d'ajouter le commentaire.",
    };
  }

  revalidatePath("/protected");
  revalidatePath("/incidents");

  return { success: "Commentaire ajoute." };
}

export async function assignIncidentAction(
  _prevState: IncidentActionState,
  formData: FormData,
): Promise<IncidentActionState> {
  const context = await getCurrentContext();

  if ("error" in context) {
    return { error: context.error };
  }

  if (!["admin", "manager"].includes(context.profile.role)) {
    return {
      error:
        "Seuls les admins et managers peuvent assigner un incident a un operateur.",
    };
  }

  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const assignedTo = String(formData.get("assignedTo") ?? "").trim();

  if (!incidentId) {
    return { error: "Incident introuvable pour l'assignation." };
  }

  const incidentResponse = await context.supabase
    .from("incidents")
    .select("id, organization_id, assigned_to, module_code, title")
    .eq("id", incidentId)
    .eq("organization_id", context.profile.organization_id)
    .maybeSingle();

  if (incidentResponse.error || !incidentResponse.data) {
    return {
      error:
        incidentResponse.error?.message ||
        "Incident introuvable dans ton organisation.",
    };
  }

  const assigneeId: string | null = assignedTo || null;
  let assigneeName = "Non assigne";

  if (assigneeId) {
    const assigneeResponse = await context.supabase
      .from("profiles")
      .select("id, full_name, role, team_code, organization_id")
      .eq("id", assigneeId)
      .eq("organization_id", context.profile.organization_id)
      .maybeSingle();

    if (assigneeResponse.error || !assigneeResponse.data) {
      return {
        error:
          assigneeResponse.error?.message ||
          "Operateur selectionne introuvable.",
      };
    }

    if (assigneeResponse.data.role !== "operator") {
      return { error: "L'assignation doit cibler un operateur." };
    }

    if (assigneeResponse.data.team_code !== incidentResponse.data.module_code) {
      return {
        error:
          "L'operateur doit appartenir au departement concerne par l'incident.",
      };
    }

    assigneeName = assigneeResponse.data.full_name || "Operateur";
  }

  const updateResponse = await context.supabase
    .from("incidents")
    .update({
      assigned_to: assigneeId,
      assigned_by: context.user.id,
      status: assigneeId ? "acknowledged" : "new",
    })
    .eq("id", incidentId)
    .eq("organization_id", context.profile.organization_id);

  if (updateResponse.error) {
    return {
      error:
        updateResponse.error.message ||
        "Impossible de mettre a jour l'assignation.",
    };
  }

  const eventResponse = await context.supabase.from("incident_events").insert({
    incident_id: incidentId,
    organization_id: context.profile.organization_id,
    actor_id: context.user.id,
    event_type: "assigned",
    payload: {
      assigned_to: assigneeId,
      assigned_to_name: assigneeName,
      module_code: incidentResponse.data.module_code,
      title: incidentResponse.data.title,
    },
  });

  if (eventResponse.error) {
    return {
      error:
        eventResponse.error.message ||
        "Assignation effectuee, mais journal non enregistre.",
    };
  }

  revalidatePath("/protected");
  revalidatePath("/incidents");

  return {
    success: assigneeId
      ? "Incident assigne a l'operateur."
      : "Assignation retiree.",
  };
}
