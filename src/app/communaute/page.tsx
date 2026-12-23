import Link from "next/link";
import { metaPage } from "@/lib/seo";
import type { AccountType } from "@prisma/client";
import { SiteHeader, SiteFooter, SectionTitle, AdSlot, PageBanner, LangSwitch } from "@/components/site/chrome";
import { ContentList } from "@/components/site/content";
import { db } from "@/lib/db";
import { listContents, publicProfileWhere } from "@/lib/content";
import { profileHref } from "@/lib/routes";

export const metadata = metaPage("/communaute", "Communauté", "L'annuaire de la diaspora béninoise : membres, entreprises, associations et artistes. Inscription gratuite.", { fr: "/communaute", en: "/en/community" });

/* Accueil communauté (CDC §7.5) : quatre annuaires, compteurs réels et
   derniers inscrits en base. Jamais de nom ni de chiffre inventé. */

const TYPES: { type: AccountType; pre: string; em: string; href: string; cta: string; vide: string }[] = [
  { type: "MEMBER", pre: "Membres", em: "", href: "/communaute/membres", cta: "Tout l'annuaire", vide: "Personne n'est encore visible dans l'annuaire." },
  { type: "COMPANY", pre: "Entreprises", em: "", href: "/communaute/entreprises", cta: "Toutes les entreprises", vide: "Vous dirigez une entreprise ? Elle peut être la première." },
  { type: "ASSOCIATION", pre: "Associations", em: "", href: "/communaute/associations", cta: "Toutes les associations", vide: "Votre association peut être la première de l'annuaire." },
  { type: "ARTIST", pre: "Artistes &", em: "groupes", href: "/communaute/artistes", cta: "Tous les artistes", vide: "Artiste ou groupe ? Ouvrez la page des artistes." },
];

export default async function CommunautePage() {
  const [tuiles, publies] = await Promise.all([
    Promise.all(
      TYPES.map(async (t) => {
        const where = await publicProfileWhere(t.type === "MEMBER" ? {} : { user: { status: "ACTIVE", accountType: t.type } });
        const [n, derniers] = await Promise.all([
          db.profile.count({ where }),
          db.profile.findMany({ where, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, slug: true, displayName: true, city: true, country: true } }),
        ]);
        return { ...t, n, derniers };
      }),
    ),
    listContents({ types: ["MEMBER_ARTICLE", "EVENT", "JOB", "INTERNSHIP", "CLASSIFIED", "HELP_REQUEST"], take: 3 }),
  ]);

  return (
    <>
      <SiteHeader />
      <PageBanner
        pre="La"
        em="communauté"
        desc="Membres, entreprises, associations, artistes : quatre annuaires alimentés par les inscrits eux-mêmes. Inscription gratuite, publication immédiate."
      >
        <Link href="/inscription" className="whitespace-nowrap rounded bg-accent px-5 py-3 text-[0.95rem] font-bold text-ink hover:bg-accent-dark">
          Créer mon profil gratuit
        </Link>
        <LangSwitch fr="/communaute" en="/en/community" current="fr" />
      </PageBanner>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-10">
            <div className="grid gap-4 sm:grid-cols-2">
              {tuiles.map((t) => (
                <section key={t.type} className="flex flex-col bg-paper-2 p-6">
                  <h2 className="section-title text-2xl">
                    {t.pre} {t.em && <em>{t.em}</em>}
                  </h2>
                  {t.derniers.length === 0 ? (
                    <p className="mt-2 leading-relaxed text-ink-2">{t.vide}</p>
                  ) : (
                    <>
                      <p className="mt-1 text-ink-2">{t.n.toLocaleString("fr-FR")} fiche{t.n > 1 ? "s" : ""}, dont les plus récentes :</p>
                      <ul className="mt-4 space-y-3">
                        {t.derniers.map((p) => (
                          <li key={p.id} className="flex items-center gap-3">
                            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light font-display font-bold text-primary-dark">
                              {p.displayName[0]}
                            </span>
                            <span className="min-w-0">
                              <Link href={profileHref(p.slug)} className="block truncate font-bold hover:text-primary">{p.displayName}</Link>
                              <span className="block truncate text-sm text-muted">{[p.city, p.country].filter(Boolean).join(", ")}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                  <Link href={t.derniers.length === 0 ? "/inscription" : t.href} className="mt-auto inline-flex min-h-11 items-center self-start pt-4 font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                    {t.derniers.length === 0 ? "S'inscrire gratuitement" : t.cta}
                  </Link>
                </section>
              ))}
            </div>

            <section>
              <SectionTitle pre="Publié par la" em="communauté" href="/magazine" />
              <ContentList
                items={publies.items}
                empty={{ title: "Rien de publié par la communauté pour l'instant", text: "Les articles, événements, offres et annonces déposés par les membres apparaîtront ici.", href: "/publier", cta: "Publier un contenu" }}
              />
            </section>
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6 text-center">
              <p className="font-display text-lg font-bold">Inscrivez-vous, publiez</p>
              <p className="mt-1 text-sm text-ink-2">Profil gratuit, visible dans l&apos;annuaire, publication immédiate de vos contenus.</p>
              <Link href="/inscription" className="mt-3 inline-block whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Je m&apos;inscris
              </Link>
            </div>
            <div className="bg-paper-2 p-6">
              <h3 className="section-title text-xl">La diaspora <em>par pays</em></h3>
              <p className="mt-2 text-sm text-ink-2">Membres, événements, adresses et offres de chaque pays, avec les contacts utiles.</p>
              <Link href="/pays" className="mt-3 inline-block whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                Choisir mon pays
              </Link>
            </div>
            <div className="bg-paper-2 p-6">
              <h3 className="section-title text-xl">Compétences de la <em>diaspora</em></h3>
              <p className="mt-2 text-sm text-ink-2">L&apos;initiative du HCBE pour mobiliser les expertises de l&apos;extérieur au service de projets au Bénin.</p>
              <Link href="/communaute/competences" className="mt-3 inline-block whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                En savoir plus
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
