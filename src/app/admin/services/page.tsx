import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import type { ContentType } from "@prisma/client";
import { db } from "@/lib/db";
import { contentHref } from "@/lib/routes";
import { LIGNE, PAR_PAGE, lireListe, nbPages, type ParamsListe } from "@/lib/admin-liste";
import { un, type Param } from "@/lib/params";
import { estTermine } from "@/lib/temps";
import { ActionsContenu, PagesListe, RechercheListe } from "@/components/admin/liste-outils";
import { PageHead, Card, Choix, TableShell, Th, Td, EmptyState, ContentStatusBadge, fmtDate, fmtNumber, type AdminContentType } from "@/components/admin/ui";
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

export default async function AdminServicesPage({ searchParams }: { searchParams: Promise<ParamsListe & { rubrique?: Param }> }) {
  await exigerEquipe();
  const sp = await searchParams;
  const rubrique = un(sp.rubrique);
  const now = new Date();
  const accueil = rubrique === "ACCUEIL";
  const r = RUBRIQUES.find((x) => x.type === rubrique) ?? RUBRIQUES[0];
  const liste = await lireListe(sp);
  const where = { ...liste.where, type: r.type };
  const trouves = accueil ? 0 : await db.content.count({ where });
  const page = Math.min(liste.page, nbPages(trouves));
  const [parType, hebergements, rows] = await Promise.all([
    db.content.groupBy({ by: ["type"], where: { type: { in: RUBRIQUES.map((x) => x.type) } }, _count: { _all: true } }),
    db.hostingOffer.count(),
    accueil ? [] :
      db.content.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        take: PAR_PAGE,
        skip: (page - 1) * PAR_PAGE,
        select: {
          ...LIGNE,
          place: { select: { category: true } },
          event: { select: { startsAt: true, endsAt: true, category: true } },
          classified: { select: { category: true } },
          deal: { select: { validTo: true } },
          help: { select: { category: true } },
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

      {!accueil && <RechercheListe base="/admin/services" q={liste.q} etat={liste.etat} fixes={{ rubrique: r.type }} />}
      {accueil ? <AccueilAdminCard /> : (
            <Card title={`${r.titre} (${fmtNumber(trouves)})`} action={<Link href={contentHref(r.type)} className="whitespace-nowrap text-sm font-bold text-primary hover:underline">Voir sur le site</Link>}>
              {rows.length === 0 && (liste.q || liste.etat) ? (
                <EmptyState title="Rien ne correspond à votre recherche." />
              ) : rows.length === 0 ? (
                <EmptyState title={r.vide}>Cliquez sur « Ajouter » en haut de la page : la rubrique cessera d&apos;être vide pour les visiteurs.</EmptyState>
              ) : (
                <TableShell head={<><Th>Titre</Th><Th>{r.type === "EVENT" ? "Date" : r.type === "DEAL" ? "Validité" : "Catégorie"}</Th><Th>Lieu</Th><Th>Auteur</Th><Th>État</Th><Th>Publié</Th><Th>&nbsp;</Th></>}>
                  {rows.map((c) => {
                    const detail =
                      c.type === "EVENT"
                        ? [c.event?.category, c.event ? fmtDate(c.event.startsAt) : null].filter(Boolean).join(" · ")
                        : c.type === "DEAL"
                          ? c.deal?.validTo ? `valable jusqu'au ${fmtDate(c.deal.validTo)}` : "—"
                          : c.place?.category ?? c.classified?.category ?? c.help?.category ?? "—";
                    const passe = (!!c.expiresAt && c.expiresAt < now) || (!!c.event && estTermine(c.event, now)) || (!!c.deal?.validTo && c.deal.validTo < now);
                    return (
                      <tr key={c.id} className="hover:bg-primary-faint/60">
                        <Td className="max-w-[300px] truncate font-semibold">{c.title}</Td>
                        <Td className="text-ink-2">{detail || "—"}</Td>
                        <Td className="whitespace-nowrap text-ink-2">{[c.city, c.country].filter(Boolean).join(", ") || "—"}</Td>
                        <Td className="text-ink-2">{c.ownerProfile?.displayName ?? "—"}</Td>
                        <Td><ContentStatusBadge status={c.status} passe={passe} /></Td>
                        <Td className="whitespace-nowrap text-muted">{fmtDate(c.publishedAt)}</Td>
                        <Td>
                          <ActionsContenu c={c} />
                        </Td>
                      </tr>
                    );
                  })}
                </TableShell>
              )}
              <PagesListe base="/admin/services" page={page} total={trouves} params={{ rubrique: r.type, q: liste.q, etat: liste.etat }} />
            </Card>
      )}
    </>
  );
}
