import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { SiteHeader, SiteFooter, SectionTitle, AdSlot } from "@/components/site/chrome";
import { PartnersBand } from "@/components/site/partners-band";
import { LiveTicker } from "@/components/site/live-ticker";
import { MapBand } from "@/components/site/map-band";
import { ContentCard, contentMeta } from "@/components/site/content";
import { VoletsAccueil } from "@/components/site/volets-accueil";
import { volets } from "@/lib/volets";
import { AfficheAccueil } from "@/components/site/affiche-accueil";
import { affiche, etatAffiche } from "@/lib/affiche";
import { auth } from "@/lib/auth";
import { listContents, mapData, siteCounts } from "@/lib/content";
import { db } from "@/lib/db";
import { un, type Param } from "@/lib/params";
import { contentHref } from "@/lib/routes";
import { PROFIL_LIEN } from "@/lib/profil-public";
import { LienProfil } from "@/components/site/lien-profil";
import { typo } from "@/lib/typo";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/* Accueil (CDC §7.2). Ordre : ce qui manque du pays, puis ce qui est vivant (mémoire, entraide,
   magazine), puis les rubriques qui ont du contenu, la carte, et un seul bloc pour
   toutes les rubriques encore vides. Tout est lu en base, aucun chiffre inventé. */

const BOUTON = "inline-flex min-h-12 items-center justify-center rounded px-6 font-bold transition-colors";
const LIEN = "inline-flex min-h-11 items-center gap-2 font-bold underline decoration-2 underline-offset-4";

export default async function Home({ searchParams }: { searchParams: Promise<{ carte?: Param }> }) {
  const theme = un((await searchParams).carte);
  const [session, memoire, entraide, une, articles, offres, adresses, bonsPlans, agenda, experts, counts, carte, voeux] = await Promise.all([
    auth(),
    listContents({ types: ["MEMORY_PLACE"], take: 6 }),
    listContents({ types: ["HELP_REQUEST"], take: 6 }),
    listContents({ types: ["ARTICLE", "MEMBER_ARTICLE"], featured: true, take: 1 }),
    listContents({ types: ["ARTICLE", "MEMBER_ARTICLE"], take: 5 }),
    listContents({ types: ["JOB", "INTERNSHIP"], take: 3 }),
    listContents({ types: ["PLACE"], take: 3 }),
    listContents({ types: ["DEAL"], take: 3 }),
    listContents({ types: ["EVENT"], upcoming: true, take: 3 }),
    db.profile.findMany({ where: { expertStatus: "APPROVED", user: { status: "ACTIVE" } }, orderBy: { expertAt: "desc" }, take: 3, select: { id: true, ...PROFIL_LIEN, headline: true, city: true, country: true, expertDomain: true } }),
    siteCounts(),
    mapData(),
    affiche(),
  ]);

  /* La fête annonce le prochain événement, les lieux leur nombre : le reste est dans lib/volets.ts. */
  /* Une exposition déjà commencée n'est pas « le prochain rendez-vous » : elle ne sert que s'il n'y a rien d'autre. */
  const hier = new Date(new Date().getTime() - 864e5);
  const aVenir = agenda.items.find((e) => e.event && e.event.startsAt >= hier);
  const prochain = aVenir ?? agenda.items[0];
  const nbLieux = counts.byType.MEMORY_PLACE ?? 0;
  const photos = await volets({
    ...(prochain ? { fete: `${aVenir ? "Prochain rendez-vous" : "En ce moment"} : ${typo(prochain.title)}${prochain.city ? ` (${prochain.city})` : ""}.` } : {}),
    ...(nbLieux > 1 ? { lieux: `Ganvié, Ouidah, Abomey : ${nbLieux} lieux à revoir, ou à montrer aux enfants.` } : {}),
  });

  /* Un article n'apparaît qu'une fois : la une, puis les autres. */
  const premier = une.items[0] ?? articles.items[0];
  const suivants = articles.items.filter((a) => a.id !== premier?.id).slice(0, 3);

  const rubriques = [
    { pre: "Offres", em: "emploi & stages", href: "/emploi", items: offres.items },
    { pre: "Événements", em: "à venir", href: "/agenda", items: agenda.items },
    { pre: "Bonnes", em: "adresses", href: "/adresses", items: adresses.items },
    { pre: "Bons plans &", em: "réductions", href: "/bons-plans", items: bonsPlans.items },
  ].filter((r) => r.items.length > 0);

  const aOuvrir = [
    { vide: offres.items.length === 0, titre: "Une offre d'emploi ou un stage", texte: "Vous recrutez, ou votre entreprise cherche un stagiaire.", action: "Déposer une offre", href: "/publier?type=JOB" },
    { vide: agenda.items.length === 0, titre: "Un événement", texte: "Fête, conférence, match, rencontre d'association.", action: "Annoncer un événement", href: "/publier?type=EVENT" },
    { vide: adresses.items.length === 0, titre: "Une bonne adresse", texte: "Le restaurant, le salon ou la boutique que vous recommandez.", action: "Proposer une adresse", href: "/publier?type=PLACE" },
    { vide: !premier, titre: "Un article", texte: "Votre parcours, un portrait, une nouvelle de votre communauté.", action: "Écrire un article", href: "/publier?type=MEMBER_ARTICLE" },
    { vide: entraide.items.length === 0, titre: "Un coup de main", texte: "Une aide que vous cherchez, ou que vous pouvez donner.", action: "Publier une demande", href: "/publier?type=HELP_REQUEST" },
    { vide: experts.length === 0, titre: "Vos compétences", texte: "Le HCBE relie les expertises de la diaspora aux projets du Bénin.", action: "Proposer mes compétences", href: "/compte/competences" },
  ].filter((r) => r.vide);

  return (
    <>
      <SiteHeader accueil />
      {/* « Voir sur la carte » mène ici avec ?carte= : on ne cache pas la carte demandée. */}
      {voeux && !theme && etatAffiche(voeux) === "en-ligne" && <AfficheAccueil key={voeux.image} image={voeux.image} texte={voeux.texte} />}

      <main>
        {/* Une question et cinq photos qui répondent : chacune ouvre une rubrique. Dessous, qui nous sommes. */}
        <section className="relative bg-primary-darker text-white" aria-labelledby="t-accueil">
          <h1 id="t-accueil" className="titre-volets text-balance font-display font-extrabold">
            Qu’est-ce qui vous <span className="font-script text-[1.28em] font-bold leading-[0.7] tracking-normal text-accent">manque</span> du pays&nbsp;?
          </h1>
          <VoletsAccueil volets={photos} />
          <div className="mx-auto max-w-6xl px-5 py-7 sm:px-4 lg:py-8">
            <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
              <p className="max-w-xl text-pretty text-lg leading-relaxed">
                <strong className="font-display font-extrabold">Le réseau des Béninois, où qu’ils vivent.</strong> Trouvez des compatriotes près de chez vous, demandez ou donnez un coup de main.
              </p>
              <div className="flex flex-wrap gap-3">
                {session?.user ? (
                  <Link href="/publier" className={`${BOUTON} bg-accent text-ink hover:bg-accent-dark`}>Publier</Link>
                ) : (
                  <Link href="/inscription" className={`${BOUTON} bg-accent text-ink hover:bg-accent-dark`}>Rejoindre</Link>
                )}
                <a href="#explorer" className={`${BOUTON} border-2 border-white/70 text-white hover:border-white hover:bg-white hover:text-primary-darker`}>Explorer</a>
              </div>
            </div>
            {photos.some((v) => v.credit) && (
              <p className="mt-5 text-xs leading-relaxed text-white/75">
                Photos :{" "}
                {photos.filter((v) => v.credit).map((v, i) => (
                  <span key={v.cle}>
                    {i > 0 && " ; "}
                    {v.titre.toLowerCase()}, {v.source ? <a href={v.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-white">{v.credit}</a> : v.credit}
                  </span>
                ))}
              </p>
            )}
          </div>
        </section>

        <LiveTicker />
        <div id="explorer" />

        {/* Lieux de mémoire : mosaïque de photos ; sans photos, une affiche de noms. */}
        {memoire.items.length > 0 && (
          <section className="relative bg-accent text-ink" aria-labelledby="t-memoire">
            <div aria-hidden className="wax-bg-jaune absolute inset-y-0 left-0 hidden w-2/5 [mask-image:linear-gradient(90deg,#000_45%,transparent)] lg:block" />
            <div className="relative mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-14 lg:py-20">
              <div>
                <h2 id="t-memoire" className="text-balance font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                  Revenir aux <span className="font-script text-[1.3em] font-bold leading-[0.8] text-primary-darker">racines</span>
                </h2>
                <p className="mt-4 max-w-md text-pretty leading-relaxed">
                  Palais, musées, villages et lieux de la mémoire de l&apos;esclavage : préparez votre visite ou racontez-les à vos enfants.
                </p>
                <Link href="/memoire" className={`${BOUTON} mt-6 bg-primary-darker text-white hover:bg-primary-dark`}>
                  {(counts.byType.MEMORY_PLACE ?? 0) > memoire.items.length ? `Voir les ${counts.byType.MEMORY_PLACE} lieux` : "Voir les lieux"}
                </Link>
              </div>
              {memoire.items.filter((l) => l.cover).length >= 3 ? (
                <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-x-5">
                  {memoire.items.filter((l) => l.cover).map((l) => (
                    <li key={l.id} className="max-sm:nth-[n+5]:hidden">
                      <Link href={contentHref(l.type, l.slug)} className="group block">
                        <span className="relative block aspect-[4/3] overflow-hidden bg-ink/10">
                          <Image src={l.cover!} alt="" fill unoptimized sizes="(min-width: 640px) 16rem, 50vw" className="photo-cadree transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" />
                        </span>
                        <span className="mt-2.5 block text-balance font-display text-lg font-extrabold leading-snug decoration-2 underline-offset-4 group-hover:underline">{typo(l.title)}</span>
                        {l.city && <span className="mt-0.5 block text-[0.95rem] font-semibold">{l.city}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="border-t-2 border-ink">
                  {memoire.items.map((l) => (
                    <li key={l.id} className="border-b border-ink/30 max-sm:nth-[n+5]:hidden">
                      <Link href={contentHref(l.type, l.slug)} className="group grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline">
                        <span className="text-balance font-display text-xl font-extrabold leading-snug decoration-2 underline-offset-4 group-hover:underline sm:text-2xl">{typo(l.title)}</span>
                        {l.city && <span className="font-semibold">{l.city}</span>}
                        {l.excerpt && <span className="line-clamp-2 max-w-[62ch] text-[0.95rem] leading-relaxed sm:col-span-2 sm:line-clamp-1">{l.excerpt}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {/* Entraide */}
        {entraide.items.length > 0 && (
          <section className="mx-auto max-w-6xl px-4 py-14 lg:py-20" aria-labelledby="t-entraide">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
              <div className="max-w-xl">
                <h2 id="t-entraide" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                  Un coup de <span className="font-script text-[1.3em] font-bold leading-[0.8] text-primary">main</span>
                </h2>
                <p className="mt-3 text-pretty leading-relaxed text-ink-2">Ils cherchent un contact, un partenaire ou un conseil. Vous connaissez peut-être la bonne personne.</p>
              </div>
              <Link href="/publier?type=HELP_REQUEST" className={`${BOUTON} bg-primary text-white hover:bg-primary-dark`}>Demander ou proposer</Link>
            </div>
            <ul className="mt-8 grid gap-x-12 border-t border-line md:grid-cols-2">
              {entraide.items.map((e) => (
                <li key={e.id} className="border-b border-line max-md:nth-[n+4]:hidden">
                  <Link href={contentHref(e.type, e.slug)} className="group flex h-full items-start justify-between gap-5 py-5">
                    <span className="min-w-0">
                      <span className="block font-display text-lg font-bold leading-snug group-hover:text-primary">{typo(e.title)}</span>
                      {e.excerpt && <span className="mt-1.5 line-clamp-2 text-[0.95rem] leading-relaxed text-ink-2">{e.excerpt}</span>}
                      <span className="mt-2 block text-sm font-semibold text-muted">
                        {e.help?.urgent && <strong className="mr-2 text-danger">Urgent</strong>}
                        {[e.city, e.country].filter(Boolean).join(", ")}
                      </span>
                    </span>
                    <ArrowRight aria-hidden className="mt-1 h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/pratique/chercher-trouver" className={`${LIEN} mt-5 text-primary hover:text-primary-dark`}>
              Toute l&apos;entraide{entraide.total > entraide.items.length ? ` (${entraide.total})` : ""}
            </Link>
          </section>
        )}

        {/* Magazine : l'article de tête en grand, les autres à côté. */}
        {premier && (
          <section className="bg-paper-2" aria-labelledby="t-magazine">
            <div className="mx-auto max-w-6xl px-4 py-14 lg:py-20">
              <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
                <h2 id="t-magazine" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                  À lire dans le <span className="font-script text-[1.3em] font-bold leading-[0.8] text-primary">magazine</span>
                </h2>
                <Link href="/magazine" className={`${LIEN} text-primary hover:text-primary-dark`}>Tous les articles</Link>
              </div>
              <div className={`mt-8 grid gap-8 ${suivants.length > 0 ? "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14" : ""}`}>
                <article>
                  {premier.cover && (
                    <Link href={contentHref(premier.type, premier.slug)} tabIndex={-1} aria-hidden className="relative mb-5 block aspect-[3/2] overflow-hidden bg-line">
                      <Image src={premier.cover} alt="" fill unoptimized sizes="(min-width: 1024px) 58vw, 100vw" className="photo-cadree" />
                    </Link>
                  )}
                  <h3 className="text-balance font-display text-2xl font-extrabold leading-tight sm:text-4xl">
                    <Link href={contentHref(premier.type, premier.slug)} className="hover:text-primary">{typo(premier.title)}</Link>
                  </h3>
                  {premier.excerpt && <p className="mt-4 max-w-[60ch] text-pretty text-lg leading-relaxed text-ink-2">{premier.excerpt}</p>}
                  <Link href={contentHref(premier.type, premier.slug)} aria-label={`Lire l'article : ${premier.title}`} className={`${BOUTON} mt-6 border-2 border-primary text-primary hover:bg-primary hover:text-white`}>Lire l&apos;article</Link>
                </article>
                {suivants.length > 0 && (
                  <ul className="border-t border-ink/20">
                    {suivants.map((a) => (
                      <li key={a.id} className="border-b border-ink/20 py-5">
                        <h3 className="text-balance font-display text-xl font-bold leading-snug">
                          <Link href={contentHref(a.type, a.slug)} className="hover:text-primary">{typo(a.title)}</Link>
                        </h3>
                        {a.excerpt && <p className="mt-2 line-clamp-3 leading-relaxed text-ink-2">{a.excerpt}</p>}
                        {contentMeta(a).length > 0 && <p className="mt-2 text-sm font-semibold text-muted">{contentMeta(a).join(", ")}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Rubriques qui ont déjà du contenu */}
        {(rubriques.length > 0 || experts.length > 0) && (
          <div className="mx-auto max-w-6xl space-y-12 px-4 pt-14 lg:pt-20">
            {rubriques.map((r) => (
              <section key={r.href}>
                <SectionTitle pre={r.pre} em={r.em} href={r.href} />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {r.items.map((o) => <ContentCard key={o.id} item={o} compact={!o.cover} label={false} />)}
                </div>
              </section>
            ))}
            {experts.length > 0 && (
              <section>
                <SectionTitle pre="Compétences de la" em="diaspora" href="/communaute/competences" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {experts.map((p) => (
                    <article key={p.id} className="bg-paper-2 p-5">
                      <p className="font-bold leading-tight"><LienProfil p={p} className="hover:text-primary" /></p>
                      <p className="text-sm text-ink-2">{p.expertDomain}{p.headline ? ` · ${p.headline}` : ""}</p>
                      <p className="card-location mt-1">{[p.city, p.country].filter(Boolean).join(" · ")}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        <AdSlot slot="MID" section="accueil" className="mx-auto max-w-6xl px-4 pt-14 lg:pt-20" />

        {/* La carte, avec les membres et les pays */}
        <section id="carte" className="pt-14 lg:pt-20" aria-labelledby="t-carte">
          <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-8 gap-y-4 px-4 pb-8">
            <div className="max-w-xl">
              <h2 id="t-carte" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                Qui vit près de chez <span className="font-script text-[1.3em] font-bold leading-[0.8] whitespace-nowrap text-primary">vous&nbsp;?</span>
              </h2>
              <p className="mt-3 text-pretty leading-relaxed text-ink-2">
                {counts.members > 0 ? (
                  <>
                    <strong className="text-ink">{counts.members.toLocaleString("fr-FR")} membre{counts.members > 1 ? "s" : ""}</strong>
                    {counts.countries > 0 && <> dans <strong className="text-ink">{counts.countries} pays</strong></>} : touchez un point pour voir qui s&apos;y trouve.
                  </>
                ) : (
                  "Les membres apparaissent ici, ville par ville."
                )}
              </p>
            </div>
            <Link href={session?.user ? "/communaute/membres" : "/inscription"} className={`${BOUTON} bg-primary text-white hover:bg-primary-dark`}>
              {session?.user ? "Voir les membres" : "Apparaître sur la carte"}
            </Link>
          </div>
          <MapBand key={theme} theme={theme} fixe data={carte} membres={counts.members} pays={counts.countries} />
        </section>

        {/* Un seul bloc pour toutes les rubriques encore vides */}
        {aOuvrir.length > 0 && (
          <section className="wax-bg bg-primary-darker text-white" aria-labelledby="t-premier">
            <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-14 lg:py-20">
              <div>
                <h2 id="t-premier" className="text-balance font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                  Soyez le premier à <span className="font-script text-[1.3em] font-bold leading-[0.8] text-accent">publier</span>
                </h2>
                <p className="mt-4 text-pretty leading-relaxed text-white/90">
                  Ces rubriques attendent leur premier contenu. C&apos;est gratuit et en ligne aussitôt.
                </p>
                <Link href="/compte/alertes" className={`${LIEN} mt-4 text-accent hover:text-white`}>Me prévenir par e-mail</Link>
              </div>
              <ul className="border-t border-white/30">
                {aOuvrir.map((r) => (
                  <li key={r.href} className="border-b border-white/30">
                    <Link href={r.href} className="group flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-4">
                      <span className="min-w-0 sm:flex-1">
                        <span className="block font-display text-xl font-bold">{r.titre}</span>
                        <span className="mt-0.5 block text-white/85">{r.texte}</span>
                      </span>
                      <span className="inline-flex items-center gap-2 font-bold text-accent decoration-2 underline-offset-4 group-hover:underline">
                        {r.action} <ArrowRight aria-hidden className="h-4 w-4" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <PartnersBand />
      </main>

      <SiteFooter fresque={false} />
    </>
  );
}
