"use client";

import { useActionState } from "react";
import { completeSetup, type SetupState } from "@/app/setup/actions";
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

const initialState: SetupState = {};

export function SetupForm({ email }: { email: string }) {
  const [state, formAction, isPending] = useActionState(
    completeSetup,
    initialState,
  );

  return (
    <Card className="rounded-[28px] border-white/80 bg-white/90 shadow-[0_30px_80px_-45px_rgba(22,53,92,0.35)]">
      <CardHeader>
        <CardTitle className="text-2xl text-primary">
          Configuration initiale
        </CardTitle>
        <CardDescription className="leading-6">
          On termine le paramEtrage de ton espace pour que tu puisses acceder au
          tableau de pilotage avec le compte <strong>{email}</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor="fullName">Ton nom complet</Label>
            <Input
              id="fullName"
              name="fullName"
              placeholder="Ex: Aminata Diop"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="organizationName">Nom de l&apos;organisation</Label>
            <Input
              id="organizationName"
              name="organizationName"
              placeholder="Ex: JOJ Dakar Ops"
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="activeEventName">Nom de l&apos;evenement actif</Label>
            <Input
              id="activeEventName"
              name="activeEventName"
              placeholder="Ex: Jeux Olympiques de la Jeunesse Dakar 2026"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="primarySiteName">Nom du site principal</Label>
            <Input
              id="primarySiteName"
              name="primarySiteName"
              placeholder="Ex: Centre de commandement Dakar"
              required
            />
          </div>

          {state.error ? (
            <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {state.error}
            </p>
          ) : null}

          <Button
            type="submit"
            className="mt-2 h-11 rounded-full"
            disabled={isPending}
          >
            {isPending ? "Configuration..." : "Finaliser l'espace de travail"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
