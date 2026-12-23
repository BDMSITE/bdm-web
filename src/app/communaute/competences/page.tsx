import Link from "next/link";
import { metaPage } from "@/lib/seo";
import { simples, type Param } from "@/lib/params";
import { SiteHeader, SiteFooter, AdSlot, PageBanner, SectionTitle } from "@/components/site/chrome";
import { EmptyState } from "@/components/site/content";
import { db } from "@/lib/db";
import { PROFIL_LIEN, estPublic } from "@/lib/profil-public";
import { LienProfil } from "@/components/site/lien-profil";
import { EXPERT_MODE_LABEL, expertModes } from "@/lib/competences";
import { DemandeExpertForm } from "./demande-form";
import { Stethoscope, Scale, Cpu, GraduationCap } from "lucide-react";

export const metadata = metaPage("/communaute/competences", "Compétences de la diaspora", "Les experts béninois du monde entier, validés par le HCBE, au service des projets du Bénin.");

/* Compétences de la diaspora : initiative du HCBE pour relier les expertises
   de l'extérieur aux projets du Bénin. Les experts affichés ont proposé leurs
   compétences depuis leur espace et ont été validés par le HCBE. */

const DOMAINES = [
  { icon: Stethoscope, t: "Santé", d: "Médecins, soignants, chercheurs." },
  { icon: Cpu, t: "Ingénierie & numérique", d: "Ingénieurs, développeurs, architectes." },
  { icon: Scale, t: "Droit & finance", d: "Juristes, analystes, gestionnaires." },
  { icon: GraduationCap, t: "Enseignement & recherche", d: "Enseignants, formateurs, chercheurs." },
];

const ERREURS: Record<string, string> = {
  nom: "Indiquez votre nom.",
  organisation: "Indiquez votre organisation.",
  email: "Adresse e-mail invalide.",
  domaine: "Choisissez un domaine.",
  besoin: "Décrivez votre besoin (40 caractères minimum).",
  consent: "Vous devez accepter la mise en relation.",
  spam: "Le formulaire n'a pas pu être envoyé.",
  envoi: "Envoi impossible pour le moment. Réessayez dans quelques instants.",
  trop: "Trop de demandes depuis votre connexion : réessayez dans une heure.",
  robot: "Vérification anti-robot échouée : rechargez la page et réessayez.",
};

export default async function CompetencesPage({ searchParams }: { searchParams: Promise<Partial<Record<"erreur" | "envoye", Param>>> }) {
  const sp = simples(await searchParams);
  const experts = await db.profile.findMany({
    where: { expertStatus: "APPROVED", user: { status: "ACTIVE" } },
    orderBy: { expertAt: "desc" },
    take: 60,
    select: { id: true, ...PROFIL_LIEN, city: true, country: true, headline: true, expertDomain: true, expertModes: true, expertPitch: true },
  });
  const parDomaine = new Map<string, number>();
  for (const e of experts) parDomaine.set(e.expertDomain ?? "Autre", (parDomaine.get(e.expertDomain ?? "Autre") ?? 0) + 1);
  return (
    <>
      <SiteHeader />
      <PageBanner
        pre="Compétences de la"
        em="diaspora"
        desc="La diaspora est une ressource pour le Bénin. Le HCBE souhaite mettre en relation les Béninois de l'extérieur avec les projets du pays : mentorat, missions courtes, conseil à distance."
      >
        <Link href="/compte/competences" className="whitespace-nowrap rounded bg-accent px-5 py-3 text-[0.95rem] font-bold text-ink hover:bg-accent-dark">
          Proposer mes compétences
        </Link>
      </PageBanner>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-10">
            <section>
              <SectionTitle pre="Le" em="principe" />
              <ol className="grid gap-4 sm:grid-cols-3">
                {[
                  { t: "Vous décrivez vos compétences", d: "Depuis votre espace : domaine, façon de contribuer (mentorat, mission courte, conseil à distance), ce que vous proposez." },
                  { t: "Le HCBE vérifie", d: "Chaque profil expert est relu avant d'apparaître dans cette rubrique." },
                  { t: "Les projets vous contactent", d: "Par le formulaire relais du site : votre e-mail n'est jamais exposé." },
                ].map((s, i) => (
                  <li key={s.t} className="bg-paper-2 p-6">
                    <span className="font-display text-3xl font-black text-line">{i + 1}</span>
                    <h3 className="mt-1 font-bold">{s.t}</h3>
                    <p className="mt-1 text-sm text-ink-2">{s.d}</p>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <SectionTitle pre="Domaines" em="recherchés" />
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {DOMAINES.map((d) => (
                  <article key={d.t} className="bg-paper-2 p-6">
                    <d.icon aria-hidden className="h-7 w-7 text-primary" strokeWidth={2.2} />
                    <h3 className="mt-2 font-bold">{d.t}</h3>
                    <p className="mt-1 text-sm text-ink-2">{d.d}</p>
                  </article>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">Liste indicative : toutes les expertises utiles au Bénin sont les bienvenues.</p>
            </section>

            <section>
              <SectionTitle pre="Les" em="experts" />
              {experts.length === 0 ? (
                <EmptyState
                  title="Les premiers profils experts arrivent"
                  text="Cette rubrique s'ouvre dès que les premiers profils auront été vérifiés par le HCBE. Vous exercez à l'étranger et voulez contribuer à un projet au Bénin ? Proposez vos compétences."
                  href="/compte/competences"
                  cta="Proposer mes compétences"
                />
              ) : (
                <>
                  <p className="mb-4 text-sm text-ink-2">
                    <strong>{experts.length}</strong> expert{experts.length > 1 ? "s" : ""} validé{experts.length > 1 ? "s" : ""} par le HCBE ·{" "}
                    {[...parDomaine.entries()].map(([d, n]) => `${d} (${n})`).join(" · ")}
                  </p>
                  <ul className="grid gap-4 sm:grid-cols-2">
                    {experts.map((e) => (
                      <li key={e.id} className="flex flex-col bg-paper-2 p-6">
                        <p className="text-sm font-semibold text-primary">{e.expertDomain}</p>
                        <h3 className="mt-1 font-display text-xl font-extrabold leading-tight">
                          <LienProfil p={e} className="hover:underline" />
                        </h3>
                        <p className="card-location mt-1">{[e.city, e.country].filter(Boolean).join(", ") || "Lieu non renseigné"}{e.headline ? ` — ${e.headline}` : ""}</p>
                        <p className="mt-2 text-xs font-semibold text-ink-2">{expertModes(e.expertModes).map((m) => EXPERT_MODE_LABEL[m]).join(" · ")}</p>
                        <p className="mt-2 line-clamp-4 text-sm text-ink-2">{e.expertPitch}</p>
                        <Link href={estPublic(e) ? `/communaute/membres/${e.slug}#ecrire` : `/compte/messages?a=${e.slug}`} className="mt-4 inline-block self-start rounded border-2 border-primary px-3 py-1.5 text-xs font-bold text-primary hover:bg-primary hover:text-white">
                          Contacter
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-muted">Contact par la messagerie du site : l&apos;e-mail de l&apos;expert n&apos;est jamais communiqué.</p>
                </>
              )}
            </section>

            <section id="demande">
              <SectionTitle pre="Je cherche" em="un expert" />
              <p className="mb-4 text-sm text-ink-2">Institution, entreprise, association au Bénin : décrivez votre besoin, le HCBE fait le lien avec les experts validés.</p>
              <DemandeExpertForm erreur={sp.erreur ? (Object.hasOwn(ERREURS, sp.erreur) ? ERREURS[sp.erreur] : ERREURS.spam) : null} envoye={Boolean(sp.envoye)} />
            </section>
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6">
              <h3 className="section-title text-xl">
                Partager son <em>expertise</em>
              </h3>
              <p className="mt-2 text-sm text-ink-2">
                Décrivez vos compétences et vos disponibilités depuis votre espace : le HCBE relit chaque proposition avant de la publier ici.
              </p>
              <Link href="/compte/competences" className="mt-3 inline-block w-full rounded bg-primary px-4 py-3 text-center text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Proposer mes compétences
              </Link>
            </div>
            <div className="bg-paper-2 p-6 text-sm text-ink-2">
              <p className="font-bold text-ink">Vous portez un projet au Bénin ?</p>
              <p className="mt-2">Institution, entreprise, association : dites-nous quelles expertises vous cherchez.</p>
              <Link href="#demande" className="mt-3 inline-block whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                Décrire mon besoin
              </Link>
            </div>
            <AdSlot slot="SIDE" section="communaute" />
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
