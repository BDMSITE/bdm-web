import type { Metadata } from "next";
import Link from "next/link";
import { exigerEquipe } from "@/lib/equipe";
import { PageHead, Card } from "@/components/admin/ui";
import { FicheForm } from "../fiche-form";

export const metadata: Metadata = { title: "Créer un compte" };

export default async function NouveauComptePage() {
  await exigerEquipe();
  return (
    <>
      <Link href="/admin/communaute" className="inline-flex min-h-10 items-center text-sm font-bold text-primary-dark hover:underline">← Tous les membres</Link>
      <PageHead title="Créer un compte" desc="Vous préparez la fiche de quelqu'un. Cette personne reçoit ensuite un lien pour la relire et la valider : rien n'est visible avant." />
      <Card title="Sa fiche"><FicheForm /></Card>
    </>
  );
}
