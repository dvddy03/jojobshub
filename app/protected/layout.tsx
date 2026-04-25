import { AuthButton } from "@/components/auth-button";
import { ProtectedNav } from "@/components/protected-nav";
import { hasEnvVars } from "@/lib/utils";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <nav className="flex items-center justify-between rounded-[28px] border border-white/70 bg-white/85 px-5 py-4 shadow-[0_30px_80px_-45px_rgba(22,53,92,0.45)] backdrop-blur">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <Link
                href="/"
                className="text-xs font-medium uppercase tracking-[0.25em] text-muted-foreground"
              >
                JOJ Dakar 2026
              </Link>
              <p className="text-lg font-bold text-primary">JOJ Ops Hub</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {hasEnvVars ? (
              <Suspense>
                <AuthButton />
              </Suspense>
            ) : (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                Variables Supabase manquantes
              </span>
            )}
          </div>
        </nav>

        <div className="py-5">
          <ProtectedNav />
        </div>

        <div className="flex-1 py-3">
          {children}
        </div>

        <footer className="border-t border-primary/10 py-6 text-center text-sm text-slate-500">
          Base produit JOJ Ops Hub construite avec Next.js et Supabase
        </footer>
      </div>
    </main>
  );
}
