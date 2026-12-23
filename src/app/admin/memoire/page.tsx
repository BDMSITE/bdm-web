import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { LIGNE, PAR_PAGE, lireListe, nbPages, type ParamsListe } from "@/lib/admin-liste";
import { ActionsContenu, PagesListe, RechercheListe } from "@/components/admin/liste-outils";
import { deleteCelebrityAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { PageHead, Card, TableShell, Th, Td, EmptyState, ContentStatusBadge, fmtDate } from "@/components/admin/ui";
import { MemoryPlacePanel, CelebrityForm } from "./form";

export const metadata: Metadata = { title: "Mémoire & portraits" };

/* Mémoire : lieux de mémoire (MEMORY_PLACE) et fiches « Béninois qui comptent » (Celebrity). */

export default async function AdminMemoirePage({ searchParams }: { searchParams: Promise<ParamsListe> }) {
  await exigerEquipe();
  const liste = await lireListe(await searchParams);
  const where = { ...liste.where, type: "MEMORY_PLACE" as const };
  const total = await db.content.count({ where });
  const page = Math.min(liste.page, nbPages(total));
  const [lieux, celebrites] = await Promise.all([
    db.content.findMany({ where, orderBy: { updatedAt: "desc" }, take: PAR_PAGE, skip: (page - 1) * PAR_PAGE, select: LIGNE }),
    db.celebrity.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, slug: true, domain: true } }),
  ]);

  return (
    <>
      <PageHead title="Mémoire & portraits" desc="Les lieux de mémoire et les Béninois qui comptent.">
        <Link href="/memoire" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-xl border border-line bg-paper px-4 py-2 text-sm font-bold text-ink hover:border-primary hover:text-primary-dark">
          Voir sur le site
        </Link>
        <MemoryPlacePanel />
        <CelebrityForm />
      </PageHead>

      <div className="space-y-6">
        <Card title={`Lieux de mémoire (${total})`}>
          {(total > PAR_PAGE || liste.q || liste.etat) && <div className="px-5"><RechercheListe base="/admin/memoire" q={liste.q} etat={liste.etat} /></div>}
          {lieux.length === 0 && (liste.q || liste.etat) ? (
            <EmptyState title="Aucun lieu ne correspond à votre recherche." />
          ) : lieux.length === 0 ? (
            <EmptyState title="Aucun lieu de mémoire enregistré.">
              Cliquez sur « Nouveau lieu de mémoire » pour ajouter le premier.
            </EmptyState>
          ) : (
            <TableShell head={<><Th>Lieu</Th><Th>Ville, pays</Th><Th>État</Th><Th>Publié</Th><Th>&nbsp;</Th></>}>
              {lieux.map((l) => (
                <tr key={l.id} className="hover:bg-primary-faint/60">
                  <Td className="font-semibold">{l.title}</Td>
                  <Td className="whitespace-nowrap text-ink-2">{[l.city, l.country].filter(Boolean).join(", ") || "—"}</Td>
                  <Td><ContentStatusBadge status={l.status} /></Td>
                  <Td className="whitespace-nowrap text-muted">{fmtDate(l.publishedAt)}</Td>
                  <Td>
                    <ActionsContenu c={l} />
                  </Td>
                </tr>
              ))}
            </TableShell>
          )}
          <PagesListe base="/admin/memoire" page={page} total={total} params={{ q: liste.q, etat: liste.etat }} />
        </Card>

        <Card title={`Béninois qui comptent (${celebrites.length})`}>
          {celebrites.length === 0 ? (
            <EmptyState title="Aucune fiche pour l'instant.">
              Cliquez sur « Nouveau portrait » : nom, domaine, biographie, photo. La fiche apparaît dans le magazine.
            </EmptyState>
          ) : (
            <TableShell head={<><Th>Nom</Th><Th>Domaine</Th><Th>&nbsp;</Th></>}>
              {celebrites.map((c) => (
                <tr key={c.id} className="hover:bg-primary-faint/60">
                  <Td className="font-semibold">{c.name}</Td>
                  <Td className="text-ink-2">{c.domain ?? "—"}</Td>
                  <Td>
                    <div className="flex flex-nowrap justify-end gap-2">
                      <Link href={`/admin/memoire/personnalites/${c.id}`} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-lg border border-line bg-paper px-3 text-[0.8125rem] font-bold text-ink hover:border-primary hover:text-primary-dark">
                        Modifier
                      </Link>
                      <ActionButton action={deleteCelebrityAction} fields={{ id: c.id }} label="Supprimer" tone="danger" confirm={`Supprimer définitivement le portrait de ${c.name} ? Sa photo et sa biographie seront perdues.`} />
                    </div>
                  </Td>
                </tr>
              ))}
            </TableShell>
          )}
        </Card>
      </div>
    </>
  );
}
