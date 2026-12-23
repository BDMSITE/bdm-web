import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { aFaire } from "@/lib/admin-a-faire";
import { idsComptes, idsContenus } from "@/lib/sans-accent";
import { contentHref, profileHref, CONTENT_LABEL } from "@/lib/routes";
import { moderateContentAction, resolveReportAction, moderateRecommendationAction, setContentStatusAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { RejectForm } from "./reject-form";
import { RemoveForm } from "./remove-form";
import { PageHead, Badge, Choix, ContentStatusBadge, EditLink, fmtDepuis } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Modération" };

/* Modération : les membres publient directement (décision du 22/12/2026). L'équipe parcourt les
   publications en ligne et supprime celles qui ne sont pas conformes (REJECTED, motif envoyé à l'auteur).
   « À relire » : publications supprimées puis corrigées par leur auteur, en attente d'un accord.
   Signalement : laisser en ligne (clôture) ou supprimer. `?id=` : une seule publication, depuis sa page publique. */

const VUES = ["publications", "signalements", "contenus", "avis", "supprimees"] as const;
const PAR_VUE = 50;
const VIDES: Record<string, { titre: string; texte: string }> = {
  publications: { titre: "Aucune publication de membre", texte: "Dès qu'un membre publie un article, une offre, une annonce, un événement ou une adresse, vous le trouvez ici." },
  contenus: { titre: "Rien à relire", texte: "Quand l'auteur d'une publication supprimée la corrige, elle arrive ici : vous décidez si elle revient sur le site." },
  supprimees: { titre: "Aucune publication supprimée", texte: "Les publications que l'équipe supprime sont gardées ici. Vous pouvez les remettre en ligne en cas d'erreur." },
};
const FICHE = "scroll-mt-6 rounded-2xl bg-paper target:ring-4 target:ring-accent";
const PIED = "flex flex-wrap items-start gap-2 border-t border-line px-5 py-4";
const LIEN = "font-semibold text-ink hover:text-primary-dark hover:underline";

function Vide({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-paper px-6 py-10">
      <p className="font-display text-lg font-bold">{titre}</p>
      <p className="mt-1 max-w-prose text-ink-2">{children}</p>
    </div>
  );
}

export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ voir?: string; q?: string; id?: string }> }) {
  await exigerEquipe();
  const [sp, attente] = await Promise.all([searchParams, aFaire()]);
  const vue = VUES.find((v) => v === sp.voir) ?? "publications";
  const now = new Date();

  const q = (sp.q ?? "").trim().slice(0, 100);
  const surContenus = vue === "publications" || vue === "supprimees" || vue === "contenus";
  const [parTitre, parAuteur] = q && surContenus ? await Promise.all([idsContenus(q, { tous: true }), idsComptes(q)]) : [[], []];
  const deMembre = { ownerProfile: { user: { role: "USER" as const } } };
  const filtreVue = vue === "contenus" ? { status: "IN_MODERATION" as const } : { status: vue === "supprimees" ? ("REJECTED" as const) : ("PUBLISHED" as const), ...deMembre };

  const [contenus, signalements, avis] = await Promise.all([
    !surContenus ? [] : db.content.findMany({
      where: sp.id ? { id: sp.id } : { ...filtreVue, ...(q && { OR: [{ id: { in: parTitre } }, { ownerProfile: { userId: { in: parAuteur } } }] }) },
      orderBy: vue === "contenus" ? { updatedAt: "asc" } : vue === "supprimees" ? { updatedAt: "desc" } : { publishedAt: "desc" },
      take: PAR_VUE,
      select: { id: true, type: true, slug: true, status: true, title: true, excerpt: true, body: true, cover: true, document: true, city: true, country: true, createdAt: true, publishedAt: true, moderationNote: true, ownerProfile: { select: { displayName: true, slug: true } } },
    }),
    vue !== "signalements" ? [] : db.report.findMany({
      where: { status: "open" },
      orderBy: { createdAt: "asc" },
      take: 50,
      select: { id: true, reason: true, createdAt: true, content: { select: { id: true, title: true, type: true, slug: true } }, reporter: { select: { name: true, email: true } } },
    }),
    vue !== "avis" ? [] : db.recommendation.findMany({
      where: { status: "IN_MODERATION" },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: { id: true, text: true, createdAt: true, author: { select: { profile: { select: { slug: true, displayName: true } } } }, profile: { select: { slug: true, displayName: true } }, content: { select: { title: true, type: true, slug: true } } },
    }),
  ]);

  const ailleurs = [
    { n: attente.experts, l: "experts", href: "/admin/competences" },
    { n: attente.accueils, l: "hébergements", href: "/admin/services?rubrique=ACCUEIL" },
    { n: attente.fichesPro, l: "fiches pro", href: "/admin/communaute?statut=PRO_A_VALIDER" },
  ].filter((a) => a.n > 0);

  return (
    <>
      <PageHead title="Modération" desc="Les membres publient directement sur le site. Supprimez ici ce qui ne respecte pas les règles." />

      <Choix
        label="Vues de la modération"
        items={[
          { href: "/admin/moderation", label: "Publications", actif: vue === "publications" },
          { href: "/admin/moderation?voir=signalements", label: "Signalements", n: attente.signalements, actif: vue === "signalements" },
          { href: "/admin/moderation?voir=contenus", label: "À relire", n: attente.contenus, actif: vue === "contenus" },
          { href: "/admin/moderation?voir=avis", label: "Avis entre membres", n: attente.avis, actif: vue === "avis" },
          { href: "/admin/moderation?voir=supprimees", label: "Supprimées", actif: vue === "supprimees" },
          ...ailleurs.map((a) => ({ href: a.href, label: a.l.charAt(0).toUpperCase() + a.l.slice(1), n: a.n, actif: false })),
        ]}
      />

      {surContenus && (vue !== "contenus" || contenus.length > 0) && !sp.id && (
        <form action="/admin/moderation" className="mb-4 flex flex-wrap gap-2">
          {vue !== "publications" && <input type="hidden" name="voir" value={vue} />}
          <input type="search" name="q" defaultValue={q} aria-label="Chercher une publication" placeholder="Un titre, un membre, une ville…" className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-paper px-4 text-[0.9375rem] focus:border-primary focus:outline-none sm:max-w-md" />
          <button className="min-h-11 rounded-xl border border-line bg-paper px-5 text-[0.9375rem] font-bold hover:border-primary hover:text-primary-dark">Chercher</button>
        </form>
      )}
      {sp.id && <p className="mb-4"><Link href="/admin/moderation" className="font-bold text-primary-dark hover:underline">Voir toutes les publications</Link></p>}

      {surContenus && (contenus.length === 0 ? (
        <Vide titre={q || sp.id ? "Aucune publication trouvée" : VIDES[vue].titre}>{q || sp.id ? "Essayez un autre mot, ou regardez dans l'autre onglet." : VIDES[vue].texte}</Vide>
      ) : (
        <>
          <ul className="space-y-4">
            {contenus.map((c) => {
              const lieu = [c.city, c.country].filter(Boolean).join(", ");
              return (
                <li key={c.id} id={c.id} className={FICHE}>
                  <div className="px-5 pb-4 pt-5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
                      <Badge tone="green">{CONTENT_LABEL[c.type]}</Badge>
                      {(sp.id || vue === "supprimees") && <ContentStatusBadge status={c.status} />}
                      <span>
                        {c.ownerProfile ? <>Par <Link href={profileHref(c.ownerProfile.slug)} className={LIEN}>{c.ownerProfile.displayName}</Link></> : "Sans auteur"}, {fmtDepuis(c.publishedAt ?? c.createdAt, now)}
                      </span>
                      {lieu && <span>{lieu}</span>}
                    </div>
                    <h2 className="mt-2.5 text-balance font-display text-xl font-bold leading-snug">{c.title}</h2>
                    {c.excerpt && <p className="mt-1.5 max-w-prose text-[0.9375rem] text-ink-2">{c.excerpt}</p>}
                    {c.status === "REJECTED" && c.moderationNote && <p className="mt-2 max-w-prose rounded-xl bg-danger-light px-4 py-3 text-[0.9375rem]">Motif envoyé : {c.moderationNote}</p>}
                    {c.body && (
                      <details className="mt-3">
                        <summary className="inline-flex min-h-9 cursor-pointer items-center text-sm font-bold text-primary-dark hover:underline">Lire le texte complet</summary>
                        <p className="mt-2 max-w-prose whitespace-pre-line rounded-xl bg-paper-2 px-4 py-3 text-[0.9375rem] leading-relaxed">{c.body}</p>
                        {c.cover && <p className="mt-2 text-sm"><a href={c.cover} target="_blank" rel="noopener noreferrer" className="font-bold text-primary-dark underline underline-offset-4">Voir l&apos;image jointe</a></p>}
                        {c.document && <p className="mt-2 text-sm"><a href={c.document} target="_blank" rel="noopener noreferrer" className="font-bold text-primary-dark underline underline-offset-4">Voir le document joint (PDF)</a></p>}
                      </details>
                    )}
                  </div>
                  <div className={PIED}>
                    {c.status === "IN_MODERATION" ? (
                      <>
                        <ActionButton action={moderateContentAction} fields={{ id: c.id, decision: "publish" }} label="Remettre sur le site" tone="primary" grand />
                        <EditLink id={c.id} label="Corriger avant" grand />
                        <RejectForm id={c.id} />
                      </>
                    ) : c.status === "PUBLISHED" ? (
                      <>
                        <Link href={contentHref(c.type, c.slug)} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-xl border border-line bg-paper px-5 text-[0.9375rem] font-bold text-ink hover:border-primary hover:text-primary-dark">Voir sur le site</Link>
                        <EditLink id={c.id} label="Corriger" grand />
                        <RemoveForm id={c.id} titre={c.title} />
                      </>
                    ) : (
                      <>
                        <ActionButton action={setContentStatusAction} fields={{ id: c.id, status: "PUBLISHED" }} label="Remettre en ligne" tone="primary" confirm={`Remettre « ${c.title} » en ligne ?`} grand />
                        <EditLink id={c.id} label="Corriger" grand />
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {contenus.length === PAR_VUE && <p className="mt-4 text-sm text-ink-2">Les {PAR_VUE} plus récentes sont affichées. Utilisez la recherche pour en trouver une plus ancienne.</p>}
        </>
      ))}

      {vue === "signalements" && (signalements.length === 0 ? (
        <Vide titre="Aucun signalement">Quand un membre signale un contenu gênant, il arrive ici avec la raison donnée.</Vide>
      ) : (
        <ul className="space-y-4">
          {signalements.map((r) => (
            <li key={r.id} className={FICHE}>
              <div className="px-5 pb-4 pt-5">
                <p className="text-sm text-ink-2">Signalé par <span className="font-semibold text-ink">{r.reporter.name ?? r.reporter.email}</span>, {fmtDepuis(r.createdAt, now)}</p>
                <h2 className="mt-2 text-balance font-display text-xl font-bold leading-snug">
                  {r.content ? <Link href={contentHref(r.content.type, r.content.slug)} className="hover:text-primary-dark hover:underline">{r.content.title}</Link> : "Contenu déjà supprimé"}
                </h2>
                <p className="mt-2 max-w-prose rounded-xl bg-danger-light px-4 py-3 text-[0.9375rem]">{r.reason}</p>
              </div>
              <div className={PIED}>
                <ActionButton action={resolveReportAction} fields={{ id: r.id, decision: "close" }} label="Laisser en ligne" confirm="Classer ce signalement et laisser le contenu en ligne ?" grand />
                {r.content && <EditLink id={r.content.id} label="Corriger le contenu" grand />}
                {r.content && <ActionButton action={resolveReportAction} fields={{ id: r.id, decision: "remove" }} label="Supprimer du site" tone="danger" confirm={`Supprimer « ${r.content.title} » du site ? Son auteur sera prévenu par e-mail.`} grand />}
              </div>
            </li>
          ))}
        </ul>
      ))}

      {vue === "avis" && (avis.length === 0 ? (
        <Vide titre="Aucun avis à relire">Les membres peuvent recommander un autre membre ou une bonne adresse. Leur texte passe par ici avant d&apos;être visible.</Vide>
      ) : (
        <ul className="space-y-4">
          {avis.map((r) => (
            <li key={r.id} className={FICHE}>
              <div className="px-5 pb-4 pt-5">
                <p className="text-sm text-ink-2">
                  {r.author.profile ? <Link href={profileHref(r.author.profile.slug)} className={LIEN}>{r.author.profile.displayName}</Link> : "Un membre"} recommande{" "}
                  {r.profile ? <Link href={profileHref(r.profile.slug)} className={LIEN}>{r.profile.displayName}</Link> : r.content ? <Link href={contentHref(r.content.type, r.content.slug)} className={LIEN}>{r.content.title}</Link> : "un contenu"}, {fmtDepuis(r.createdAt, now)}
                </p>
                <p className="mt-2 max-w-prose text-lg leading-relaxed">« {r.text} »</p>
              </div>
              <div className={PIED}>
                <ActionButton action={moderateRecommendationAction} fields={{ id: r.id, decision: "publish" }} label="Publier l'avis" tone="primary" grand />
                <ActionButton action={moderateRecommendationAction} fields={{ id: r.id, decision: "reject" }} label="Supprimer" tone="danger" confirm="Supprimer cet avis ? Son auteur n'est pas prévenu." grand />
              </div>
            </li>
          ))}
        </ul>
      ))}
    </>
  );
}
