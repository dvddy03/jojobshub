"use client";

import { useActionState } from "react";
import {
  type IncidentActionState,
  updateIncidentStatusAction,
} from "@/app/incidents/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const initialState: IncidentActionState = {};

const statuses = [
  { value: "new", label: "Nouveau" },
  { value: "acknowledged", label: "Accuse" },
  { value: "in_progress", label: "En cours" },
  { value: "resolved", label: "Resolue" },
  { value: "closed", label: "Cloturee" },
];

export function IncidentStatusForm({
  incidentId,
  currentStatus,
}: {
  incidentId: string;
  currentStatus: string;
}) {
  const [state, formAction, isPending] = useActionState(
    updateIncidentStatusAction,
    initialState,
  );

  return (
    <form action={formAction} className="grid gap-3 rounded-2xl bg-slate-50 p-4">
      <input type="hidden" name="incidentId" value={incidentId} />
      <div className="grid gap-2">
        <Label htmlFor={`status-${incidentId}`}>Changer le statut</Label>
        <select
          id={`status-${incidentId}`}
          name="status"
          defaultValue={currentStatus}
          className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {statuses.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </select>
      </div>

      {state.error ? (
        <p className="text-sm text-red-700">{state.error}</p>
      ) : null}
      {state.success ? (
        <p className="text-sm text-emerald-700">{state.success}</p>
      ) : null}

      <Button type="submit" disabled={isPending} className="rounded-full">
        {isPending ? "Mise a jour..." : "Mettre a jour"}
      </Button>
    </form>
  );
}
