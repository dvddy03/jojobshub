"use client";

import { useActionState } from "react";
import {
  createIncidentAction,
  type CreateIncidentState,
} from "@/app/protected/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: CreateIncidentState = {};

type SiteOption = {
  id: string;
  name: string;
  code: string;
};

const modules = [
  { value: "security", label: "Securite" },
  { value: "transport", label: "Transport" },
  { value: "accreditation", label: "Accreditation" },
  { value: "protocol", label: "Protocole" },
  { value: "media", label: "Medias" },
  { value: "command", label: "Commandement" },
];

const severities = [
  { value: "low", label: "Faible" },
  { value: "medium", label: "Moyenne" },
  { value: "high", label: "Elevee" },
  { value: "critical", label: "Critique" },
];

export function IncidentCreateForm({ sites }: { sites: SiteOption[] }) {
  const [state, formAction, isPending] = useActionState(
    createIncidentAction,
    initialState,
  );

  return (
    <Card className="rounded-[28px] border-white/80 bg-white/90 shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl text-primary">
          Declarer un incident
        </CardTitle>
        <CardDescription>
          Cree un incident reel qui alimentera le dashboard et le journal
          d&apos;activite.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="title">Titre</Label>
            <Input
              id="title"
              name="title"
              placeholder="Ex: Retard navette delegation VIP"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              name="description"
              rows={4}
              className="min-h-28 w-full rounded-xl border border-input bg-white px-3 py-2 text-sm shadow-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring"
              placeholder="Contexte, impact, action immediate..."
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="moduleCode">Module source</Label>
              <select
                id="moduleCode"
                name="moduleCode"
                required
                defaultValue="security"
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {modules.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="severity">Gravite</Label>
              <select
                id="severity"
                name="severity"
                required
                defaultValue="medium"
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {severities.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="siteId">Site</Label>
            <select
              id="siteId"
              name="siteId"
              required
              defaultValue={sites[0]?.id ?? ""}
              className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.code} - {site.name}
                </option>
              ))}
            </select>
          </div>

          {state.error ? (
            <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {state.error}
            </p>
          ) : null}

          {state.success ? (
            <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {state.success}
            </p>
          ) : null}

          <Button type="submit" className="h-11 rounded-full" disabled={isPending}>
            {isPending ? "Creation..." : "Creer l'incident"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
