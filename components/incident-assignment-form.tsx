"use client";

import { useActionState } from "react";
import {
  assignIncidentAction,
  type IncidentActionState,
} from "@/app/incidents/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import Link from "next/link";

const initialState: IncidentActionState = {};

type OperatorOption = {
  id: string;
  fullName: string;
  teamCode: string;
  siteLabel: string;
  priority: "same_site" | "backup";
};

export function IncidentAssignmentForm({
  incidentId,
  currentAssignedTo,
  operators,
  siteLabel,
  moduleLabel,
}: {
  incidentId: string;
  currentAssignedTo: string | null;
  operators: OperatorOption[];
  siteLabel: string;
  moduleLabel: string;
}) {
  const [state, formAction, isPending] = useActionState(
    assignIncidentAction,
    initialState,
  );
  const sameSiteOperators = operators.filter(
    (operator) => operator.priority === "same_site",
  );
  const backupOperators = operators.filter(
    (operator) => operator.priority === "backup",
  );

  return (
    <form action={formAction} className="grid gap-3 rounded-2xl bg-slate-50 p-4">
      <input type="hidden" name="incidentId" value={incidentId} />
      <div className="grid gap-2">
        <Label htmlFor={`assignedTo-${incidentId}`}>Assigner a un operateur</Label>
        <select
          id={`assignedTo-${incidentId}`}
          name="assignedTo"
          defaultValue={currentAssignedTo ?? ""}
          className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          <option value="">Non assigne</option>
          {sameSiteOperators.length > 0 ? (
            <optgroup label={`Disponibles sur ${siteLabel}`}>
              {sameSiteOperators.map((operator) => (
                <option key={operator.id} value={operator.id}>
                  {operator.fullName} - {operator.teamCode}
                </option>
              ))}
            </optgroup>
          ) : null}
          {backupOperators.length > 0 ? (
            <optgroup label="Renforts autres sites">
              {backupOperators.map((operator) => (
                <option key={operator.id} value={operator.id}>
                  {operator.fullName} - {operator.siteLabel}
                </option>
              ))}
            </optgroup>
          ) : null}
        </select>
      </div>

      {operators.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          Aucun operateur du departement <strong>{moduleLabel}</strong> n&apos;est
          disponible pour l&apos;instant. Cree-en un ou ajoute un rattachement de
          site depuis <Link href="/team" className="font-semibold underline">Equipe</Link>.
        </div>
      ) : null}

      {operators.length > 0 && sameSiteOperators.length === 0 ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          Aucun operateur de <strong>{moduleLabel}</strong> n&apos;est rattache
          au site <strong>{siteLabel}</strong>. Les profils proposes ci-dessus
          viennent d&apos;autres sites.
        </div>
      ) : null}

      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      {state.success ? (
        <p className="text-sm text-emerald-700">{state.success}</p>
      ) : null}

      <Button type="submit" disabled={isPending} className="rounded-full">
        {isPending ? "Assignation..." : "Mettre a jour l'assignation"}
      </Button>
    </form>
  );
}
