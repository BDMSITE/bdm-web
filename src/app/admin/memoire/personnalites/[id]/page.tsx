import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHead } from "@/components/admin/ui";
import { EditCelebrityForm, type CelebrityFormValues } from "../../form";
import { liensPersonnalite } from "@/lib/personnalites";

export const metadata: Metadata = { title: "Modifier une personnalité" };

/* Édition d'une fiche « Béninois qui comptent » (table Celebrity).
   L'accès est filtré par proxy.ts (rôle rédaction / modération / admin). */

export default async function AdminEditCelebrityPage({ params }: { params: Promise<{ id: string }> }) {
  await exigerEquipe();
  const { id } = await params;
  const celebrity = await db.celebrity.findUnique({ where: { id } });
  if (!celebrity) notFound();

  const values: CelebrityFormValues = {
    name: celebrity.name,
    domain: celebrity.domain ?? "",
    bio: celebrity.bio ?? "",
    photo: celebrity.photo ?? "",
    links: liensPersonnalite(celebrity.links),
  };

  return (
    <>
      <p className="mb-4 text-sm">
        <Link href="/admin/memoire" className="font-bold text-primary hover:underline">← Retour à Mémoire &amp; portraits</Link>
      </p>
      <PageHead title={celebrity.name} desc={`Personnalité${celebrity.domain ? ` · ${celebrity.domain}` : ""} · adresse : ${celebrity.slug} (inchangée à la modification)`}>
        <Link href="/magazine/beninois-qui-comptent" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-xl border border-line bg-paper px-4 py-2 text-sm font-bold text-ink hover:border-primary hover:text-primary-dark">
          Page publique
        </Link>
      </PageHead>

      <EditCelebrityForm id={celebrity.id} values={values} />
    </>
  );
}
