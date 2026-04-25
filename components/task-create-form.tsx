"use client";

import { createTaskAction, type TaskActionState } from "@/app/tasks/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useActionState } from "react";

const initialState: TaskActionState = {};

type SiteOption = {
  id: string;
  code: string;
  name: string;
};

type IncidentOption = {
  id: string;
  title: string;
  moduleCode: string;
  siteId: string | null;
  status: string;
};

type OperatorOption = {
  id: string;
  fullName: string;
  teamCode: string;
  siteLabel: string;
};

const departments = [
  { value: "security", label: "Securite" },
  { value: "transport", label: "Transport" },
  { value: "accreditation", label: "Accreditation" },
  { value: "protocol", label: "Protocole" },
  { value: "media", label: "Medias" },
  { value: "command", label: "Commandement" },
];

const priorities = [
  { value: "low", label: "Faible" },
  { value: "medium", label: "Moyenne" },
  { value: "high", label: "Elevee" },
  { value: "critical", label: "Critique" },
];

export function TaskCreateForm({
  sites,
  incidents,
  operators,
}: {
  sites: SiteOption[];
  incidents: IncidentOption[];
  operators: OperatorOption[];
}) {
  const [state, formAction, isPending] = useActionState(
    createTaskAction,
    initialState,
  );

  return (
    <Card className="rounded-[28px] border-white/80 bg-white/90 shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl text-primary">Creer une tache</CardTitle>
        <CardDescription>
          Transforme une consigne operationnelle en action concrete assignee a un
          operateur.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="title">Titre</Label>
            <input
              id="title"
              name="title"
              placeholder="Ex: Controler acces porte nord"
              required
              className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              name="description"
              rows={4}
              placeholder="Contexte, consigne et resultat attendu..."
              className="min-h-24 w-full rounded-xl border border-input bg-white px-3 py-2 text-sm shadow-sm outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="departmentCode">Departement</Label>
              <select
                id="departmentCode"
                name="departmentCode"
                defaultValue="security"
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {departments.map((department) => (
                  <option key={department.value} value={department.value}>
                    {department.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="priority">Priorite</Label>
              <select
                id="priority"
                name="priority"
                defaultValue="medium"
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {priorities.map((priority) => (
                  <option key={priority.value} value={priority.value}>
                    {priority.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="siteId">Site</Label>
              <select
                id="siteId"
                name="siteId"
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

            <div className="grid gap-2">
              <Label htmlFor="assignedTo">Operateur</Label>
              <select
                id="assignedTo"
                name="assignedTo"
                defaultValue=""
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Non assigne</option>
                {operators.map((operator) => (
                  <option key={operator.id} value={operator.id}>
                    {operator.fullName} - {operator.siteLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="incidentId">Incident lie</Label>
              <select
                id="incidentId"
                name="incidentId"
                defaultValue=""
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                <option value="">Aucun incident</option>
                {incidents.map((incident) => (
                  <option key={incident.id} value={incident.id}>
                    {incident.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="dueAt">Echeance</Label>
              <input
                id="dueAt"
                name="dueAt"
                type="datetime-local"
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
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
            {isPending ? "Creation..." : "Creer la tache"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
