"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type TaskActionState = {
  error?: string;
  success?: string;
};

const allowedPriorities = new Set(["low", "medium", "high", "critical"]);
const allowedStatuses = new Set(["todo", "in_progress", "blocked", "done"]);
const allowedDepartments = new Set([
  "security",
  "transport",
  "accreditation",
  "protocol",
  "media",
  "command",
]);

async function getTaskContext() {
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

export async function createTaskAction(
  _prevState: TaskActionState,
  formData: FormData,
): Promise<TaskActionState> {
  const context = await getTaskContext();

  if ("error" in context) {
    return { error: context.error };
  }

  if (!["admin", "manager"].includes(context.profile.role)) {
    return { error: "Seuls les admins et managers peuvent creer une tache." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const departmentCode = String(formData.get("departmentCode") ?? "").trim();
  const priority = String(formData.get("priority") ?? "").trim();
  const siteId = String(formData.get("siteId") ?? "").trim();
  const assignedTo = String(formData.get("assignedTo") ?? "").trim();
  const incidentId = String(formData.get("incidentId") ?? "").trim();
  const dueAt = String(formData.get("dueAt") ?? "").trim();

  if (!title || !departmentCode || !priority || !siteId) {
    return { error: "Merci de remplir les champs obligatoires de la tache." };
  }

  if (!allowedDepartments.has(departmentCode)) {
    return { error: "Le departement choisi n'est pas reconnu." };
  }

  if (!allowedPriorities.has(priority)) {
    return { error: "La priorite choisie n'est pas reconnue." };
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

  const activeEventResponse = await context.supabase
    .from("events")
    .select("id")
    .eq("organization_id", context.profile.organization_id)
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

  const normalizedAssignee: string | null = assignedTo || null;

  if (normalizedAssignee) {
    const assigneeResponse = await context.supabase
      .from("profiles")
      .select("id, role, team_code")
      .eq("id", normalizedAssignee)
      .eq("organization_id", context.profile.organization_id)
      .maybeSingle();

    if (assigneeResponse.error || !assigneeResponse.data) {
      return {
        error:
          assigneeResponse.error?.message ||
          "L'operateur choisi est introuvable.",
      };
    }

    if (assigneeResponse.data.role !== "operator") {
      return { error: "Une tache doit etre assignee a un operateur." };
    }

    if (assigneeResponse.data.team_code !== departmentCode) {
      return {
        error:
          "L'operateur doit appartenir au meme departement que la tache.",
      };
    }
  }

  const normalizedIncidentId: string | null = incidentId || null;

  if (normalizedIncidentId) {
    const incidentResponse = await context.supabase
      .from("incidents")
      .select("id, module_code, site_id")
      .eq("id", normalizedIncidentId)
      .eq("organization_id", context.profile.organization_id)
      .maybeSingle();

    if (incidentResponse.error || !incidentResponse.data) {
      return {
        error:
          incidentResponse.error?.message ||
          "L'incident lie est introuvable dans l'organisation.",
      };
    }

    if (incidentResponse.data.module_code !== departmentCode) {
      return {
        error:
          "Le departement de la tache doit correspondre au departement de l'incident lie.",
      };
    }
  }

  const insertResponse = await context.supabase.from("tasks").insert({
    organization_id: context.profile.organization_id,
    event_id: activeEventResponse.data?.id ?? null,
    site_id: siteId,
    incident_id: normalizedIncidentId,
    title,
    description: description || null,
    department_code: departmentCode,
    priority,
    status: "todo",
    assigned_to: normalizedAssignee,
    assigned_by: normalizedAssignee ? context.user.id : null,
    created_by: context.user.id,
    due_at: dueAt ? dueAt : null,
  });

  if (insertResponse.error) {
    return {
      error:
        insertResponse.error.message ||
        "Impossible de creer la tache pour le moment.",
    };
  }

  revalidatePath("/protected");
  revalidatePath("/incidents");
  revalidatePath("/tasks");

  return { success: "Tache creee avec succes." };
}

export async function updateTaskStatusAction(
  _prevState: TaskActionState,
  formData: FormData,
): Promise<TaskActionState> {
  const context = await getTaskContext();

  if ("error" in context) {
    return { error: context.error };
  }

  const taskId = String(formData.get("taskId") ?? "").trim();
  const status = String(formData.get("status") ?? "").trim();

  if (!taskId || !status) {
    return { error: "Tache ou statut manquant." };
  }

  if (!allowedStatuses.has(status)) {
    return { error: "Le statut choisi n'est pas reconnu." };
  }

  const taskResponse = await context.supabase
    .from("tasks")
    .select("id, status, assigned_to")
    .eq("id", taskId)
    .eq("organization_id", context.profile.organization_id)
    .maybeSingle();

  if (taskResponse.error || !taskResponse.data) {
    return {
      error:
        taskResponse.error?.message ||
        "Tache introuvable dans ton organisation.",
    };
  }

  if (
    context.profile.role === "operator" &&
    taskResponse.data.assigned_to !== context.user.id
  ) {
    return {
      error: "Tu ne peux mettre a jour que les taches qui te sont assignees.",
    };
  }

  const updateResponse = await context.supabase
    .from("tasks")
    .update({ status })
    .eq("id", taskId)
    .eq("organization_id", context.profile.organization_id);

  if (updateResponse.error) {
    return {
      error:
        updateResponse.error.message ||
        "Impossible de mettre a jour le statut de la tache.",
    };
  }

  revalidatePath("/protected");
  revalidatePath("/tasks");

  return { success: "Statut de la tache mis a jour." };
}
