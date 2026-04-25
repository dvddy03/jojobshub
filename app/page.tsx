import { AuthButton } from "@/components/auth-button";
import { Button } from "@/components/ui/button";
import { hasEnvVars } from "@/lib/utils";
import {
  ArrowRight,
  BellRing,
  ChartColumn,
  Map,
  ShieldAlert,
  TimerReset,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

const modules = [
  {
    title: "Centre de commandement",
    description:
      "Une vue unique pour suivre les incidents, les sites et les equipes en temps reel.",
    icon: ChartColumn,
  },
  {
    title: "Alertes croisees",
    description:
      "Des regles transverses pour relier securite, transport, accreditation et protocole.",
    icon: BellRing,
  },
  {
    title: "Vision multi-sites",
    description:
      "Une lecture terrain pensee pour les evenements complexes avec plusieurs zones actives.",
    icon: Map,
  },
];

const highlights = [
  "Stack simple et portable pour debuter vite",
  "Architecture compatible avec une future commercialisation",
  "Base de donnees relationnelle + temps reel avec Supabase",
  "Protection des donnees via auth et Row Level Security",
];

export default function Home() {
  return (
    <main className="min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-4 rounded-[28px] border border-white/70 bg-white/80 px-5 py-4 shadow-[0_30px_80px_-40px_rgba(22,53,92,0.45)] backdrop-blur md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
                JOJ Dakar 2026
              </p>
              <h1 className="text-xl font-bold tracking-tight text-primary">
                JOJ Ops Hub
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {hasEnvVars ? (
              <Suspense>
                <AuthButton />
              </Suspense>
            ) : (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                Renseigne d&apos;abord les variables Supabase
              </span>
            )}
          </div>
        </header>

        <section className="grid flex-1 items-center gap-8 py-10 lg:grid-cols-[1.2fr_0.8fr] lg:py-14">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-white/70 px-4 py-2 text-xs font-medium uppercase tracking-[0.22em] text-primary shadow-sm">
              <TimerReset className="h-3.5 w-3.5" />
              Plateforme de coordination operationnelle
            </div>

            <div className="space-y-4">
              <h2 className="max-w-3xl text-4xl font-black leading-tight text-primary sm:text-5xl lg:text-6xl">
                Une base produit claire pour piloter les operations terrain,
                vite et bien.
              </h2>
              <p className="max-w-2xl text-base leading-7 text-slate-700 sm:text-lg">
                Ce starter remplace le template de demonstration par un socle
                JOJ Ops Hub pret a brancher a Supabase. Il est pense pour
                commencer simplement, structurer les donnees proprement, et
                preparer un futur produit commercial.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-full px-6">
                <Link href={hasEnvVars ? "/protected" : "/auth/sign-up"}>
                  {hasEnvVars
                    ? "Ouvrir l'espace de pilotage"
                    : "Creer le premier compte"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-full px-6"
              >
                <Link href="#socle">Voir le socle technique</Link>
              </Button>
            </div>

            <ul className="grid gap-3 sm:grid-cols-2">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="rounded-2xl border border-white/70 bg-white/70 px-4 py-4 text-sm text-slate-700 shadow-sm"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-4">
            <div className="rounded-[30px] border border-primary/10 bg-primary px-6 py-6 text-primary-foreground shadow-[0_40px_90px_-45px_rgba(17,52,93,0.8)]">
              <p className="text-xs uppercase tracking-[0.25em] text-primary-foreground/70">
                Vision
              </p>
              <h3 className="mt-3 text-2xl font-bold">
                Le dashboard devient une couche de commandement, pas un simple
                ecran.
              </h3>
              <p className="mt-4 text-sm leading-6 text-primary-foreground/85">
                Notre positionnement n&apos;est pas de remplacer chaque outil
                metier, mais d&apos;orchestrer les signaux critiques au-dessus
                des silos.
              </p>
            </div>

            <div
              id="socle"
              className="grid gap-4 rounded-[30px] border border-white/70 bg-white/85 p-5 shadow-[0_35px_85px_-55px_rgba(22,53,92,0.5)]"
            >
              {modules.map(({ title, description, icon: Icon }) => (
                <div
                  key={title}
                  className="flex items-start gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4"
                >
                  <div className="mt-1 flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-primary">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      {description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
