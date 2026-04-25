"use client";

import { addSiteMembershipAction, type TeamMemberActionState } from "@/app/team/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useActionState } from "react";

const initialState: TeamMemberActionState = {};

type SiteOption = {
  id: string;
  code: string;
  name: string;
};

export function TeamSiteMembershipForm({
  profileId,
  availableSites,
}: {
  profileId: string;
  availableSites: SiteOption[];
}) {
  const [state, formAction, isPending] = useActionState(
    addSiteMembershipAction,
    initialState,
  );

  if (availableSites.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-3 text-sm text-slate-500">
        Tous les sites disponibles sont deja rattaches a ce membre.
      </div>
    );
  }

  return (
    <form action={formAction} className="grid gap-3 rounded-2xl bg-white p-4">
      <input type="hidden" name="profileId" value={profileId} />
      <div className="grid gap-2">
        <Label htmlFor={`siteId-${profileId}`}>Ajouter un autre site</Label>
        <select
          id={`siteId-${profileId}`}
          name="siteId"
          defaultValue={availableSites[0]?.id ?? ""}
          className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
        >
          {availableSites.map((site) => (
            <option key={site.id} value={site.id}>
              {site.code} - {site.name}
            </option>
          ))}
        </select>
      </div>

      {state.error ? <p className="text-sm text-red-700">{state.error}</p> : null}
      {state.success ? (
        <p className="text-sm text-emerald-700">{state.success}</p>
      ) : null}

      <Button type="submit" disabled={isPending} className="rounded-full">
        {isPending ? "Ajout..." : "Ajouter le rattachement"}
      </Button>
    </form>
  );
}
