import type { Metadata } from "next";
import { exigerEquipe } from "@/lib/equipe";
import { volets } from "@/lib/volets";
import { PageHead, Card, Badge } from "@/components/admin/ui";
import { VoletForm } from "./form";

export const metadata: Metadata = { title: "Photos de l'accueil" };

/* Les cinq photos du haut de l'accueil (lib/volets.ts) : l'équipe change la photo et son crédit. */

export default async function AdminAccueilPage() {
  await exigerEquipe();
  const liste = await volets();
  return (
    <>
      <PageHead title="Photos de l'accueil" desc="« Qu'est-ce qui vous manque du pays ? » : cinq photos répondent, chacune ouvre une rubrique du site. Une photo changée ici est en ligne aussitôt." />
      <div className="space-y-6">
        {liste.map((v) => (
          <Card key={v.cle} title={v.titre} action={<Badge tone={v.changee ? "green" : "gray"}>{v.changee ? "Votre photo" : "Photo d'origine"}</Badge>}>
            <VoletForm cle={v.cle} titre={v.titre} image={v.image} changee={v.changee} credit={v.changee ? v.credit : ""} source={v.changee ? v.source : ""} />
          </Card>
        ))}
      </div>
    </>
  );
}
