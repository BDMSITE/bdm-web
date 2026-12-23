import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import type { ContentType } from "@prisma/client";
import { ArrowRight, Check, Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { aFaire } from "@/lib/admin-a-faire";
import { enLigne as visible } from "@/lib/en-ligne";
import { pasTermine } from "@/lib/temps";
import { maintenance } from "@/lib/settings";
import { CONTENT_LABEL } from "@/lib/routes";
import { AUDIT_ACTION_LABEL, auditDetail, BTN, Card, EmptyState, fmtDepuis, fmtNumber } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Accueil" };

/* Accueil du back-office, pour quelqu'un qui n'est pas technicien. Dans l'ordre :
   1. ce qui attend une décision (panneau jaune ; vert clair quand tout est à jour) ;
   2. l'état du site rubrique par rubrique, vu par un visiteur : ce qui est vide se remplit d'ici ;
   3. les gestes courants, quelques chiffres et les dernières actions. */

const JOUR = 864e5;
const pluriel = (n: number, un: string, des: string) => `${fmtNumber(n)} ${n > 1 ? des : un}`;

const GESTES = [
  { l: "Écrire un article", href: "/admin/redaction?nouveau=ARTICLE" },
  { l: "Publier une offre d'emploi", href: "/admin/emploi?nouveau=JOB" },
  { l: "Annoncer un événement", href: "/admin/services?rubrique=EVENT&nouveau=EVENT" },
  { l: "Ajouter une bonne adresse", href: "/admin/services?rubrique=PLACE&nouveau=PLACE" },
  { l: "Préparer la lettre d'information", href: "/admin/newsletter" },
  { l: "Trouver un membre", href: "/admin/communaute" },
];

export default async function AdminAccueil() {
  await exigerEquipe();
  const now = new Date();
  const il7j = new Date(now.getTime() - 7 * JOUR);
  const [session, attente, maint, file, parType, portraits, experts, sections, consulats, membres, inscrits7j, publies7j, abonnes, activite] = await Promise.all([
    auth(),
    aFaire(),
    maintenance(),
    db.content.findMany({
      where: { status: "IN_MODERATION" },
      orderBy: { createdAt: "asc" },
      take: 3,
      select: { id: true, type: true, title: true, createdAt: true, ownerProfile: { select: { displayName: true } } },
    }),
    /* Ce qu'un visiteur voit vraiment : ni date de retrait dépassée, ni événement passé. */
    db.content.groupBy({ by: ["type"], where: { ...visible(now), OR: [{ type: { not: "EVENT" } }, { event: pasTermine(now) }] }, _count: { _all: true } }),
    db.celebrity.count(),
    db.profile.count({ where: { expertStatus: "APPROVED" } }),
    db.hcbeSection.count(),
    db.consulate.count(),
    db.user.count({ where: { status: "ACTIVE" } }),
    db.user.count({ where: { createdAt: { gte: il7j }, importedFrom: null } }),
    db.content.count({ where: { ...visible(now), publishedAt: { gte: il7j } } }),
    db.subscriber.count(),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { user: { select: { name: true, email: true } } } }),
  ]);

  const prenom = (session?.user?.name ?? "").trim().split(/\s+/)[0];
  const enLigne = (...types: ContentType[]) => parType.filter((g) => types.includes(g.type)).reduce((n, g) => n + g._count._all, 0);

  const rubriques = [
    { l: "Magazine", n: enLigne("ARTICLE", "MEMBER_ARTICLE"), href: "/admin/redaction", ajout: "/admin/redaction?nouveau=ARTICLE" },
    { l: "Emploi & stages", n: enLigne("JOB", "INTERNSHIP"), href: "/admin/emploi", ajout: "/admin/emploi?nouveau=JOB" },
    { l: "Agenda", n: enLigne("EVENT"), href: "/admin/services?rubrique=EVENT", ajout: "/admin/services?rubrique=EVENT&nouveau=EVENT" },
    { l: "Bonnes adresses", n: enLigne("PLACE"), href: "/admin/services?rubrique=PLACE", ajout: "/admin/services?rubrique=PLACE&nouveau=PLACE" },
    { l: "Bons plans", n: enLigne("DEAL"), href: "/admin/services?rubrique=DEAL", ajout: "/admin/services?rubrique=DEAL&nouveau=DEAL" },
    { l: "Petites annonces", n: enLigne("CLASSIFIED"), href: "/admin/services?rubrique=CLASSIFIED", ajout: "/admin/services?rubrique=CLASSIFIED&nouveau=CLASSIFIED" },
    { l: "Entraide", n: enLigne("HELP_REQUEST"), href: "/admin/services?rubrique=HELP_REQUEST", ajout: "/admin/services?rubrique=HELP_REQUEST&nouveau=HELP_REQUEST" },
    { l: "Lieux de mémoire", n: enLigne("MEMORY_PLACE"), href: "/admin/memoire", ajout: "/admin/memoire?nouveau=MEMORY_PLACE" },
    { l: "Béninois qui comptent", n: portraits, href: "/admin/memoire", ajout: "/admin/memoire?nouveau=PORTRAIT" },
    { l: "Experts de la diaspora", n: experts, href: "/admin/competences", ajout: null },
    { l: "Sections locales du HCBE", n: sections, href: "/admin/sections", ajout: "/admin/sections" },
    { l: "Ambassades & consulats", n: consulats, href: "/admin/consulats", ajout: "/admin/consulats" },
  ];
  const vides = rubriques.filter((r) => r.n === 0).length;

  const files = [
    { n: attente.contenus, t: pluriel(attente.contenus, "contenu à relire", "contenus à relire"), href: "/admin/moderation?voir=contenus" },
    { n: attente.signalements, t: pluriel(attente.signalements, "signalement", "signalements"), href: "/admin/moderation?voir=signalements" },
    { n: attente.avis, t: pluriel(attente.avis, "avis entre membres", "avis entre membres"), href: "/admin/moderation?voir=avis" },
    { n: attente.experts, t: pluriel(attente.experts, "expert à valider", "experts à valider"), href: "/admin/competences" },
    { n: attente.accueils, t: pluriel(attente.accueils, "offre d'hébergement", "offres d'hébergement"), href: "/admin/services?rubrique=ACCUEIL" },
    { n: attente.fichesPro, t: pluriel(attente.fichesPro, "fiche professionnelle", "fiches professionnelles"), href: "/admin/communaute?statut=PRO_A_VALIDER" },
  ].filter((f) => f.n > 0);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <h1 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">
          Bonjour{prenom && <> <em className="font-script text-[1.45em] font-bold not-italic leading-none tracking-normal text-primary">{prenom}</em></>}
        </h1>
        <Link href="/admin/parametres" className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold ${maint.on ? "bg-danger-light text-danger" : "bg-paper text-ink-2 hover:text-ink"}`}>
          <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${maint.on ? "bg-danger" : "bg-primary"}`} />
          {maint.on ? "Site fermé aux visiteurs" : "Site ouvert aux visiteurs"}
        </Link>
      </div>

      {attente.total > 0 ? (
        <section aria-labelledby="attente" className="wax-bg-jaune grid gap-6 rounded-3xl bg-accent p-5 sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center">
          <div>
            <h2 id="attente" className="text-balance font-display text-3xl font-extrabold leading-[1.1] tracking-[-0.02em] text-ink sm:text-4xl">
              {attente.total > 1 ? `${fmtNumber(attente.total)} décisions vous attendent` : "Une décision vous attend"}
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {files.map((f) => (
                <li key={f.href}><Link href={f.href} className="inline-flex min-h-9 items-center rounded-full bg-paper/75 px-3.5 text-sm font-semibold text-ink hover:bg-paper">{f.t}</Link></li>
              ))}
            </ul>
            <Link href={files[0].href} className={`${BTN} mt-6 min-h-12 bg-primary-darker px-6 text-base text-white hover:bg-ink`}>
              Commencer <ArrowRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
          {file.length > 0 && (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-paper">
              {file.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/moderation?voir=contenus#${c.id}`} className="group flex items-center gap-4 px-5 py-3.5 hover:bg-primary-faint">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">{c.title}</span>
                      <span className="block truncate text-sm text-ink-2">{CONTENT_LABEL[c.type]}, {c.ownerProfile ? `par ${c.ownerProfile.displayName}, ` : ""}{fmtDepuis(c.createdAt, now)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-bold text-primary group-hover:underline">Relire</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-3xl bg-primary-light p-6 sm:p-8">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Check aria-hidden className="h-7 w-7" strokeWidth={3} /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.015em] text-primary-darker">Tout est à jour</h2>
            <p className="mt-1 text-ink-2">Personne n&apos;attend de réponse. {vides > 0 ? "C'est le bon moment pour remplir une rubrique vide." : "Toutes les rubriques ont du contenu."}</p>
          </div>
        </section>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Card>
          <div className="px-5 pb-4 pt-5">
            <h2 className="font-display text-lg font-bold">Ce que voient les visiteurs</h2>
            <p className="mt-0.5 text-sm text-ink-2">
              {vides === 0 ? "Toutes les rubriques ont au moins un contenu." : `${fmtNumber(vides)} rubrique${vides > 1 ? "s" : ""} sur ${rubriques.length} ${vides > 1 ? "sont encore vides" : "est encore vide"}.`}
            </p>
          </div>
          <ul className="grid border-t border-line sm:grid-cols-2">
            {rubriques.map((r) => (
              <li key={r.l} className="flex items-center gap-3 border-b border-line py-2 pl-5 pr-3 sm:odd:border-r sm:[&:nth-last-child(2)]:border-b-0 last:border-b-0">
                <Link href={r.href} className="min-w-0 flex-1 py-1.5 hover:text-primary-dark">
                  <span className="block truncate font-semibold">{r.l}</span>
                  {r.n === 0
                    ? <span className="mt-0.5 inline-block rounded-full bg-accent-light px-2 text-[0.8125rem] font-semibold text-ink">Vide</span>
                    : <span className="block text-sm tabular-nums text-ink-2">{fmtNumber(r.n)} en ligne</span>}
                </Link>
                {r.ajout && (
                  <Link href={r.ajout} aria-label={`Ajouter dans ${r.l}`} className={`flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-bold ${r.n === 0 ? "bg-primary-light text-primary-dark hover:bg-primary hover:text-white" : "text-primary-dark hover:bg-primary-light"}`}>
                    <Plus aria-hidden className="h-4 w-4" strokeWidth={2.5} /> Ajouter
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-6">
          <Card title="Gestes courants">
            <ul className="px-2 pb-2">
              {GESTES.map((g) => (
                <li key={g.l}>
                  <Link href={g.href} className="group flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 font-semibold hover:bg-primary-light">
                    {g.l}<ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-primary transition-transform duration-150 group-hover:translate-x-0.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Cette semaine" action={<Link href="/admin/statistiques" className="text-sm font-bold text-primary hover:underline">Tous les chiffres</Link>}>
            <dl className="px-5 pb-4 text-[0.9375rem]">
              {[
                ["Nouveaux inscrits", inscrits7j],
                ["Contenus publiés", publies7j],
                ["Membres au total", membres],
                ["Abonnés à la lettre", abonnes],
              ].map(([l, n]) => (
                <div key={l} className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-ink-2">{l}</dt>
                  <dd className="font-display text-lg font-extrabold tabular-nums">{fmtNumber(Number(n))}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>

      <Card className="mt-6" title="Dernières actions de l'équipe" action={<Link href="/admin/journal" className="text-sm font-bold text-primary hover:underline">Tout l&apos;historique</Link>}>
        {activite.length === 0 ? (
          <EmptyState title="Rien pour l'instant.">Chaque publication, refus ou réglage fait ici laissera une trace, avec le nom de la personne.</EmptyState>
        ) : (
          <ul className="divide-y divide-line border-t border-line text-[0.9375rem]">
            {activite.map((a) => {
              const quoi = auditDetail(a.meta);
              return (
                <li key={a.id} className="flex flex-wrap items-baseline justify-between gap-x-4 px-5 py-3">
                  <span className="min-w-0"><span className="font-semibold">{AUDIT_ACTION_LABEL[a.action] ?? a.action}</span>{quoi && <span className="text-ink-2"> : {quoi}</span>}</span>
                  <span className="text-sm text-muted">{a.user?.name ?? a.user?.email ?? "Automatique"}, {fmtDepuis(a.createdAt, now)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
