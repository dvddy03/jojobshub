import { SetupForm } from "@/components/setup-form";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

export default async function SetupPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/auth/login");
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile) {
    redirect("/protected");
  }

  return (
    <main className="min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center gap-8 px-4 py-10 sm:px-6 lg:grid lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:px-8">
        <section className="space-y-6">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-primary text-primary-foreground shadow-lg">
            <ShieldCheck className="h-7 w-7" />
          </div>

          <div className="space-y-4">
            <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">
              Premiere mise en route
            </p>
            <h1 className="text-4xl font-black leading-tight text-primary">
              Encore une petite etape avant d&apos;ouvrir le centre de commandement.
            </h1>
            <p className="max-w-xl text-base leading-7 text-slate-700">
              Ce formulaire cree ton organisation de depart, ton premier site
              et ton profil d&apos;admin. Une fois termine, tu seras redirige
              vers l&apos;espace protege.
            </p>
          </div>
        </section>

        <SetupForm email={user.email ?? "compte utilisateur"} />
      </div>
    </main>
  );
}
