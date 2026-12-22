import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { aFaire } from "@/lib/admin-a-faire";
import { contentHref, profileHref, CONTENT_LABEL } from "@/lib/routes";
import { moderateContentAction, resolveReportAction, moderateRecommendationAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { RejectForm } from "./reject-form";
import { PageHead, Badge, Choix, EditLink, fmtDepuis } from "@/components/admin/ui";

export const metadata: Metadata = { title: "À valider" };

/* À valider : une file à la fois (contenus, signalements, avis), une fiche lisible par élément.
   Publier = PUBLISHED (publishedAt = maintenant, indexation), Refuser = REJECTED avec motif envoyé.
   Signalement : laisser en ligne (clôture) ou retirer (ARCHIVED + clôture). */

const VUES = ["contenus", "signalements", "avis"] as const;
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

export default async function ModerationPage({ searchParams }: { searchParams: Promise<{ voir?: string }> }) {
  const [sp, attente] = await Promise.all([searchParams, aFaire()]);
  const vue = VUES.find((v) => v === sp.voir) ?? "contenus";
  const now = new Date();

  const [contenus, signalements, avis] = await Promise.all([
    vue !== "contenus" ? [] : db.content.findMany({
      where: { status: "IN_MODERATION" },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: { id: true, type: true, title: true, excerpt: true, body: true, cover: true, city: true, country: true, createdAt: true, ownerProfile: { select: { displayName: true, slug: true } } },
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
      <PageHead title="À valider" desc="Rien de ce que proposent les membres n'apparaît sur le site avant votre accord. Les plus anciens sont en premier." />

      <Choix
        label="Files d'attente"
        items={[
          { href: "/admin/moderation", label: "Contenus", n: attente.contenus, actif: vue === "contenus" },
          { href: "/admin/moderation?voir=signalements", label: "Signalements", n: attente.signalements, actif: vue === "signalements" },
          { href: "/admin/moderation?voir=avis", label: "Avis entre membres", n: attente.avis, actif: vue === "avis" },
          ...ailleurs.map((a) => ({ href: a.href, label: a.l.charAt(0).toUpperCase() + a.l.slice(1), n: a.n, actif: false })),
        ]}
      />

      {vue === "contenus" && (contenus.length === 0 ? (
        <Vide titre="Aucun contenu à relire">Dès qu&apos;un membre propose un article, une offre, une annonce, un événement ou une adresse, vous le trouverez ici.</Vide>
      ) : (
        <ul className="space-y-4">
          {contenus.map((c) => {
            const lieu = [c.city, c.country].filter(Boolean).join(", ");
            return (
              <li key={c.id} id={c.id} className={FICHE}>
                <div className="px-5 pb-4 pt-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
                    <Badge tone="green">{CONTENT_LABEL[c.type]}</Badge>
                    <span>
                      {c.ownerProfile ? <>Proposé par <Link href={profileHref(c.ownerProfile.slug)} className={LIEN}>{c.ownerProfile.displayName}</Link></> : "Proposé sans auteur"}, {fmtDepuis(c.createdAt, now)}
                    </span>
                    {lieu && <span>{lieu}</span>}
                  </div>
                  <h2 className="mt-2.5 text-balance font-display text-xl font-bold leading-snug">{c.title}</h2>
                  {c.excerpt && <p className="mt-1.5 max-w-prose text-[0.9375rem] text-ink-2">{c.excerpt}</p>}
                  {c.body && (
                    <details className="mt-3">
                      <summary className="inline-flex min-h-9 cursor-pointer items-center text-sm font-bold text-primary-dark hover:underline">Lire le texte complet</summary>
                      <p className="mt-2 max-w-prose whitespace-pre-line rounded-xl bg-paper-2 px-4 py-3 text-[0.9375rem] leading-relaxed">{c.body}</p>
                      {c.cover && <p className="mt-2 text-sm"><a href={c.cover} target="_blank" rel="noopener noreferrer" className="font-bold text-primary-dark underline underline-offset-4">Voir l&apos;image jointe</a></p>}
                    </details>
                  )}
                </div>
                <div className={PIED}>
                  <ActionButton action={moderateContentAction} fields={{ id: c.id, decision: "publish" }} label="Publier sur le site" tone="primary" grand />
                  <EditLink id={c.id} label="Corriger avant" grand />
                  <RejectForm id={c.id} />
                </div>
              </li>
            );
          })}
        </ul>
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
                {r.content && <ActionButton action={resolveReportAction} fields={{ id: r.id, decision: "remove" }} label="Retirer du site" tone="danger" confirm={`Retirer « ${r.content.title} » du site ? Vous pourrez le remettre en ligne plus tard.`} grand />}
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
