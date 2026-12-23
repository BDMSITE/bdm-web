import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { contentHref } from "@/lib/routes";
import { setContentStatusAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { PageHead, StatCard, Card, TableShell, Th, Td, EmptyState, TypeBadge, ContentStatusBadge, EditLink, fmtDate, fmtNumber } from "@/components/admin/ui";
import { JobOfferPanel } from "./form";

export const metadata: Metadata = { title: "Emploi & stages" };

/* Emploi : offres et stages (tous statuts) avec contrat, statut, expiration. Publier / Archiver. */

const JOUR = 864e5;

export default async function AdminEmploiPage() {
  await exigerEquipe();
  const now = new Date();
  const dans7j = new Date(now.getTime() + 7 * JOUR);
  const TYPES = ["JOB", "INTERNSHIP"] as const;

  const [offres, enLigne, enModeration, expirant] = await Promise.all([
    db.content.findMany({
      where: { type: { in: [...TYPES] } },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        type: true,
        title: true,
        slug: true,
        status: true,
        city: true,
        country: true,
        publishedAt: true,
        expiresAt: true,
        job: { select: { contractType: true } },
        ownerProfile: { select: { displayName: true } },
      },
    }),
    db.content.count({ where: { type: { in: [...TYPES] }, status: "PUBLISHED" } }),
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

      <Card title={`Offres (${offres.length}${offres.length === 100 ? ", 100 plus récentes" : ""})`}>
        {offres.length === 0 ? (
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
                  <Td><ContentStatusBadge status={o.status} /></Td>
                  <Td className="whitespace-nowrap text-muted">{fmtDate(o.publishedAt)}</Td>
                  <Td className={`whitespace-nowrap ${expireBientot ? "font-bold text-ink" : expiree ? "text-danger" : "text-muted"}`}>
                    {fmtDate(o.expiresAt)}
                  </Td>
                  <Td>
                    <div className="flex flex-nowrap justify-end gap-2">
                      <EditLink id={o.id} />
                      {o.status === "PUBLISHED" ? (
                        <Link href={contentHref(o.type, o.slug)} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-lg border border-line bg-paper px-3 text-[0.8125rem] font-bold text-ink hover:border-primary hover:text-primary-dark">
                          Voir
                        </Link>
                      ) : o.status !== "IN_MODERATION" ? (
                        <ActionButton action={setContentStatusAction} fields={{ id: o.id, status: "PUBLISHED" }} label="Publier" tone="primary" />
                      ) : null}
                      {o.status !== "ARCHIVED" && o.status !== "REJECTED" && o.status !== "IN_MODERATION" && (
                        <ActionButton action={setContentStatusAction} fields={{ id: o.id, status: "ARCHIVED" }} label="Retirer" confirm={`Retirer « ${o.title} » du site ? Vous pourrez la remettre en ligne.`} />
                      )}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </TableShell>
        )}
      </Card>
    </>
  );
}
