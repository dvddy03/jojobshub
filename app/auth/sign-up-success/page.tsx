import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Page() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">
                Inscription enregistree
              </CardTitle>
              <CardDescription>Confirme ton email pour continuer</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Ton compte a bien ete cree. Ouvre le mail de confirmation
                envoye par Supabase, valide ton adresse, puis reconnecte-toi.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
