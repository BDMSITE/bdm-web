import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import type { ContentType } from "@prisma/client";
import { db } from "@/lib/db";
import { contentHref } from "@/lib/routes";
import { setContentStatusAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { PageHead, Card, Choix, TableShell, Th, Td, EmptyState, ContentStatusBadge, EditLink, fmtDate, type AdminContentType } from "@/components/admin/ui";
import { ServiceContentPanel } from "./form";
import { AccueilAdminCard } from "./accueil";

export const metadata: Metadata = { title: "Agenda, adresses & annonces" };

/* Agenda, adresses & annonces : une rubrique à la fois (?rubrique=EVENT…), avec son état,
   la création par l'équipe, Modifier / Retirer. ACCUEIL = offres d'hébergement des membres. */

const RUBRIQUES: { type: ContentType; titre: string; vide: string }[] = [
  { type: "EVENT", titre: "Agenda", vide: "Aucun événement pour l'instant." },
  { type: "PLACE", titre: "Bonnes adresses", vide: "Aucune adresse pour l'instant." },
  { type: "DEAL", titre: "Bons plans", vide: "Aucun bon plan pour l'instant." },
  { type: "CLASSIFIED", titre: "Petites annonces", vide: "Aucune annonce pour l'instant." },
  { type: "HELP_REQUEST", titre: "Entraide", vide: "Aucune demande d'entraide pour l'instant." },
];

export default async function AdminServicesPage({ searchParams }: { searchParams: Promise<{ rubrique?: string }> }) {
  await exigerEquipe();
  const { rubrique } = await searchParams;
  const accueil = rubrique === "ACCUEIL";
  const r = RUBRIQUES.find((x) => x.type === rubrique) ?? RUBRIQUES[0];
  const [parType, hebergements, rows] = await Promise.all([
    db.content.groupBy({ by: ["type"], where: { type: { in: RUBRIQUES.map((x) => x.type) } }, _count: { _all: true } }),
    db.hostingOffer.count(),
    accueil ? [] :
      db.content.findMany({
        where: { type: r.type },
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
          place: { select: { category: true } },
          event: { select: { startsAt: true, category: true } },
          classified: { select: { category: true } },
          deal: { select: { validTo: true } },
          ownerProfile: { select: { displayName: true } },
        },
      }),
  ]);
  const total = (t: ContentType) => parType.find((g) => g.type === t)?._count._all ?? 0;

  return (
    <>
      <PageHead title="Agenda, adresses & annonces" desc="Choisissez une rubrique pour voir ce qu'elle contient, corriger ou ajouter.">
        {!accueil && <ServiceContentPanel type={r.type as AdminContentType} />}
      </PageHead>

      <Choix
        label="Rubriques"
        items={[
          ...RUBRIQUES.map((x) => ({ href: `/admin/services?rubrique=${x.type}`, label: x.titre, n: total(x.type), actif: !accueil && x.type === r.type })),
          { href: "/admin/services?rubrique=ACCUEIL", label: "Hébergement", n: hebergements, actif: accueil },
        ]}
      />

      {accueil ? <AccueilAdminCard /> : (
            <Card title={r.titre} action={<Link href={contentHref(r.type)} className="whitespace-nowrap text-sm font-bold text-primary hover:underline">Voir sur le site</Link>}>
              {rows.length === 0 ? (
                <EmptyState title={r.vide}>Cliquez sur « Ajouter » en haut de la page : la rubrique cessera d&apos;être vide pour les visiteurs.</EmptyState>
              ) : (
                <TableShell head={<><Th>Titre</Th><Th>{r.type === "EVENT" ? "Date" : r.type === "DEAL" ? "Validité" : "Catégorie"}</Th><Th>Lieu</Th><Th>Auteur</Th><Th>État</Th><Th>Publié</Th><Th>&nbsp;</Th></>}>
                  {rows.map((c) => {
                    const detail =
                      c.type === "EVENT"
                        ? [c.event?.category, c.event ? fmtDate(c.event.startsAt) : null].filter(Boolean).join(" · ")
                        : c.type === "DEAL"
                          ? c.deal?.validTo ? `valable jusqu'au ${fmtDate(c.deal.validTo)}` : "—"
                          : c.place?.category ?? c.classified?.category ?? "—";
                    return (
                      <tr key={c.id} className="hover:bg-primary-faint/60">
                        <Td className="max-w-[300px] truncate font-semibold">{c.title}</Td>
                        <Td className="text-ink-2">{detail || "—"}</Td>
                        <Td className="whitespace-nowrap text-ink-2">{[c.city, c.country].filter(Boolean).join(", ") || "—"}</Td>
                        <Td className="text-ink-2">{c.ownerProfile?.displayName ?? "—"}</Td>
                        <Td><ContentStatusBadge status={c.status} /></Td>
                        <Td className="whitespace-nowrap text-muted">{fmtDate(c.publishedAt)}</Td>
                        <Td>
                          <div className="flex flex-nowrap justify-end gap-2">
                            <EditLink id={c.id} />
                            {c.status === "PUBLISHED" && (
                              <Link href={contentHref(c.type, c.slug)} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-lg border border-line bg-paper px-3 text-[0.8125rem] font-bold text-ink hover:border-primary hover:text-primary-dark">
                                Voir
                              </Link>
                            )}
                            {c.status !== "PUBLISHED" && c.status !== "IN_MODERATION" && (
                              <ActionButton action={setContentStatusAction} fields={{ id: c.id, status: "PUBLISHED" }} label="Publier" tone="primary" />
                            )}
                            {c.status !== "ARCHIVED" && c.status !== "REJECTED" && c.status !== "IN_MODERATION" && (
                              <ActionButton action={setContentStatusAction} fields={{ id: c.id, status: "ARCHIVED" }} label="Retirer" confirm={`Retirer « ${c.title} » du site ? Vous pourrez le remettre en ligne.`} />
                            )}
                          </div>
                        </Td>
                      </tr>
                    );
                  })}
                </TableShell>
              )}
            </Card>
      )}
    </>
  );
}
