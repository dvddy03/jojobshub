"use client";

import { useActionState } from "react";
import {
  addIncidentCommentAction,
  type IncidentActionState,
} from "@/app/incidents/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

const initialState: IncidentActionState = {};

export function IncidentCommentForm({ incidentId }: { incidentId: string }) {
  const [state, formAction, isPending] = useActionState(
    addIncidentCommentAction,
    initialState,
  );

  return (
    <form action={formAction} className="grid gap-3 rounded-2xl bg-slate-50 p-4">
      <input type="hidden" name="incidentId" value={incidentId} />
      <div className="grid gap-2">
        <Label htmlFor={`comment-${incidentId}`}>Ajouter un commentaire</Label>
        <textarea
          id={`comment-${incidentId}`}
          name="comment"
          rows={4}
          className="min-h-24 w-full rounded-xl border border-input bg-white px-3 py-2 text-sm shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring"
          placeholder="Ex: Equipe transport en route, intervention lancee..."
          required
        />
      </div>

      {state.error ? (
        <p className="text-sm text-red-700">{state.error}</p>
      ) : null}
      {state.success ? (
        <p className="text-sm text-emerald-700">{state.success}</p>
      ) : null}

      <Button type="submit" disabled={isPending} className="rounded-full">
        {isPending ? "Envoi..." : "Ajouter le commentaire"}
      </Button>
    </form>
  );
}
