"use client";

import { createTeamMemberAction, type TeamMemberActionState } from "@/app/team/actions";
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
import { useActionState } from "react";

const initialState: TeamMemberActionState = {};

type SiteOption = {
  id: string;
  code: string;
  name: string;
};

const roles = [
  { value: "manager", label: "Manager" },
  { value: "operator", label: "Operateur" },
];

const teams = [
  { value: "security", label: "Securite" },
  { value: "transport", label: "Transport" },
  { value: "accreditation", label: "Accreditation" },
  { value: "protocol", label: "Protocole" },
  { value: "media", label: "Medias" },
  { value: "command", label: "Commandement" },
];

export function TeamMemberCreateForm({ sites }: { sites: SiteOption[] }) {
  const [state, formAction, isPending] = useActionState(
    createTeamMemberAction,
    initialState,
  );

  return (
    <Card className="rounded-[28px] border-white/80 bg-white/90 shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl text-primary">
          Creer un membre d&apos;equipe
        </CardTitle>
        <CardDescription className="leading-6">
          L&apos;admin cree ici un vrai acces `manager` ou `operator` avec son
          rattachement initial. Aucun email automatique n&apos;est necessaire
          pour commencer les tests.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="fullName">Nom complet</Label>
            <Input
              id="fullName"
              name="fullName"
              placeholder="Ex: Fatou Ndiaye"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="Ex: fatou@example.com"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="password">Mot de passe temporaire</Label>
            <Input
              id="password"
              name="password"
              type="password"
              minLength={8}
              placeholder="8 caracteres minimum"
              required
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="role">Role</Label>
              <select
                id="role"
                name="role"
                defaultValue="manager"
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {roles.map((role) => (
                  <option key={role.value} value={role.value}>
                    {role.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="teamCode">Departement</Label>
              <select
                id="teamCode"
                name="teamCode"
                defaultValue="security"
                className="h-10 rounded-xl border border-input bg-white px-3 text-sm shadow-sm outline-none focus-visible:ring-1 focus-visible:ring-ring"
              >
                {teams.map((team) => (
                  <option key={team.value} value={team.value}>
                    {team.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="siteId">Site principal</Label>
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
            {isPending ? "Creation..." : "Creer le compte"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
