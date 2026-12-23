import { exigerEquipe } from "@/lib/equipe";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { enLigne as visible } from "@/lib/en-ligne";
import { LIGNE, PAR_PAGE, lireListe, nbPages, type ParamsListe } from "@/lib/admin-liste";
import { ActionsContenu, PagesListe, RechercheListe } from "@/components/admin/liste-outils";
import { PageHead, StatCard, Card, TableShell, Th, Td, EmptyState, TypeBadge, ContentStatusBadge, fmtDate, fmtNumber } from "@/components/admin/ui";
import { JobOfferPanel } from "./form";

export const metadata: Metadata = { title: "Emploi & stages" };

/* Emploi : offres et stages (tous statuts) avec contrat, statut, expiration. Publier / Archiver. */

const JOUR = 864e5;

export default async function AdminEmploiPage({ searchParams }: { searchParams: Promise<ParamsListe> }) {
  await exigerEquipe();
  const liste = await lireListe(await searchParams);
  const now = new Date();
  const dans7j = new Date(now.getTime() + 7 * JOUR);
  const TYPES = ["JOB", "INTERNSHIP"] as const;

  const where = { ...liste.where, type: { in: [...TYPES] } };
  const total = await db.content.count({ where });
  const page = Math.min(liste.page, nbPages(total));
  const [offres, enLigne, enModeration, expirant] = await Promise.all([
    db.content.findMany({ where, orderBy: { updatedAt: "desc" }, take: PAR_PAGE, skip: (page - 1) * PAR_PAGE, select: { ...LIGNE, job: { select: { contractType: true } } } }),
    db.content.count({ where: { type: { in: [...TYPES] }, ...visible(now) } }),
    db.content.count({ where: { type: { in: [...TYPES] }, status: "IN_MODERATION" } }),
    db.content.count({ where: { type: { in: [...TYPES] }, status: "PUBLISHED", expiresAt: { gte: now, lte: dans7j } } }),
  ]);

  return (
    <>
      <PageHead title="Emploi & stages" desc="Les offres publiées par l'équipe, les entreprises et les associations.">
        <JobOfferPanel />
      </PageHead>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3">
        <StatCard label="Offres en ligne" value={fmtNumber(enLigne)} />
        <StatCard label="À relire" value={fmtNumber(enModeration)} tone={enModeration ? "warn" : "default"} hint={enModeration ? "à traiter dans « Modération »" : undefined} />
        <StatCard label="Se terminent cette semaine" value={fmtNumber(expirant)} />
      </div>

      <RechercheListe base="/admin/emploi" q={liste.q} etat={liste.etat} />
      <Card title={`${fmtNumber(total)} offre${total > 1 ? "s" : ""}`}>
        {offres.length === 0 && (liste.q || liste.etat) ? (
          <EmptyState title="Aucune offre ne correspond à votre recherche." />
        ) : offres.length === 0 ? (
          <EmptyState title="Aucune offre pour l'instant.">
            Cliquez sur « Nouvelle offre » pour en ajouter une. Celles que déposent les entreprises arrivent aussi ici.
          </EmptyState>
        ) : (
          <TableShell head={<><Th>Offre</Th><Th>Type</Th><Th>Contrat</Th><Th>Recruteur</Th><Th>État</Th><Th>Publiée</Th><Th>Se termine</Th><Th>&nbsp;</Th></>}>
            {offres.map((o) => {
              const expireBientot = o.expiresAt && o.status === "PUBLISHED" && o.expiresAt >= now && o.expiresAt <= dans7j;
              const expiree = o.expiresAt && o.expiresAt < now;
              return (
                <tr key={o.id} className="hover:bg-primary-faint/60">
                  <Td className="max-w-[230px]">
                    <p className="line-clamp-2 font-semibold">{o.title}</p>
                    <p className="text-xs text-muted">{[o.city, o.country].filter(Boolean).join(", ") || "Lieu non renseigné"}</p>
                  </Td>
                  <Td><TypeBadge type={o.type} /></Td>
                  <Td className="text-ink-2">{o.job?.contractType ?? "—"}</Td>
                  <Td className="text-ink-2">{o.ownerProfile?.displayName ?? "—"}</Td>
                  <Td><ContentStatusBadge status={o.status} passe={!!expiree} /></Td>
                  <Td className="whitespace-nowrap text-muted">{fmtDate(o.publishedAt)}</Td>
                  <Td className={`whitespace-nowrap ${expireBientot ? "font-bold text-ink" : expiree ? "text-danger" : "text-muted"}`}>
                    {fmtDate(o.expiresAt)}
                  </Td>
                  <Td>
                    <ActionsContenu c={o} />
                  </Td>
                </tr>
              );
            })}
          </TableShell>
        )}
        <PagesListe base="/admin/emploi" page={page} total={total} params={{ q: liste.q, etat: liste.etat }} />
      </Card>
    </>
  );
}
