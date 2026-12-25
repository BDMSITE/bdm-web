import { enLigne } from "@/lib/en-ligne";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader, SiteFooter, AdSlot, KeywordChips } from "@/components/site/chrome";
import { db } from "@/lib/db";
import { ogImageUrl } from "@/lib/og";
import { SITE_URL } from "@/lib/site-url";
import { ShareButtons } from "@/components/site/share-buttons";
import { Avatar } from "@/components/site/avatar";
import { EXPERT_MODE_LABEL, expertModes } from "@/lib/competences";
import { CONTENT_LABEL, contentHref, profileHref } from "@/lib/routes";
import { auth } from "@/lib/auth";
import { adhesionProposee, isAdherent } from "@/lib/adhesion";
import { RelayForm } from "@/components/site/relay-form";
import { RecommendationsBlock } from "@/components/site/recommendations";
import { publicProfileWhere, FICHE_VISIBLE } from "@/lib/content";
import { PROFIL_LIEN } from "@/lib/profil-public";
import { fmtDate } from "@/lib/dates";
import { enPays } from "@/lib/pays";
import { BadgeCheck, FileText, GraduationCap, ThumbsUp } from "lucide-react";

/* Fiche profil membre (CDC §7.5) — données en base. Le contact passe par
   un formulaire relais (S3) : l'e-mail n'est jamais affiché. */

type Props = { params: Promise<{ slug: string }> };

const TYPE_LABEL = { MEMBER: "Membre", COMPANY: "Entreprise", ASSOCIATION: "Association", ARTIST: "Artiste" } as const;

async function getProfile(slug: string) {
  return db.profile.findFirst({
    where: { slug, ...FICHE_VISIBLE },
    include: {
      user: { select: { accountType: true, createdAt: true } },
      keywords: { include: { keyword: true } },
      contents: { where: enLigne(), orderBy: { publishedAt: "desc" }, take: 10 },
      educations: { orderBy: { endYear: "desc" } },
      company: true,
      association: true,
      artist: true,
      recommendations: { where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, text: true, createdAt: true, author: { select: { profile: { select: { ...PROFIL_LIEN, photo: true } } } } } },
    },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProfile((await params).slug);
  if (!p) return { title: "Membre introuvable" };
  const title = `${p.displayName} — ${TYPE_LABEL[p.user.accountType]}`;
  const image = ogImageUrl({ title: p.displayName, kind: TYPE_LABEL[p.user.accountType], place: [p.city, p.country].filter(Boolean).join(", ") });
  const lieu = p.city ? `à ${[p.city, p.country].filter(Boolean).join(", ")}` : p.country ? enPays(p.country) : "";
  const description = [p.headline, p.bio?.replace(/\s+/g, " ")].filter(Boolean).join(". ").slice(0, 160)
    || `${TYPE_LABEL[p.user.accountType]}${lieu ? ` ${lieu}` : ""} sur Béninois du Monde, le réseau de la diaspora béninoise.`;
  return { title, description, alternates: { canonical: profileHref(p.slug) }, openGraph: { type: "profile", title, description, images: [{ url: image, width: 1200, height: 630, alt: p.displayName }] } };
}

export default async function ProfilPage({ params }: Props) {
  const [profile, session] = await Promise.all([getProfile((await params).slug), auth()]);
  if (!profile) notFound();
  const adherent = (await adhesionProposee()) && (await isAdherent(profile.userId));
  const viewerId = session?.user?.id ?? null;
  const isSelf = viewerId === profile.userId;

  const sectors = profile.keywords.filter((k) => k.keyword.family === "SECTOR").map((k) => k.keyword.name);
  const allKeywords = profile.keywords.map((k) => k.keyword.name);
  const lieu = [profile.city, profile.country].filter(Boolean).join(" · ");
  /* Une organisation s'appelle par son nom entier, une personne par son prénom. */
  const prenom = profile.user.accountType === "MEMBER" ? profile.displayName.split(" ")[0] : profile.displayName;
  const nbContenus = profile.contents.length < 10 ? profile.contents.length : await db.content.count({ where: { ownerProfileId: profile.id, ...enLigne() } });
  const role = session?.user?.role ?? "";
  const voitCv = Boolean(profile.cvPublished && profile.cvUrl) && (isSelf || session?.user?.accountType === "COMPANY" || ["EDITOR", "MODERATOR", "ADMIN"].includes(role));
  const infos = [
    ["Secteur", profile.company?.sector],
    ["Taille", profile.company?.size],
    ["Objet", profile.association?.purpose],
    ["Créée en", profile.association?.foundedYear],
    ["Membres", profile.association?.membersCount?.toLocaleString("fr-FR")],
    ["Discipline", profile.artist?.discipline],
  ].filter((i): i is [string, string | number] => Boolean(i[1]));

  const maReco = viewerId && !isSelf ? await db.recommendation.findUnique({ where: { authorId_profileId: { authorId: viewerId, profileId: profile.id } }, select: { id: true, text: true, status: true } }) : null;
  const visibles = await publicProfileWhere();
  const anciens = profile.educations.length
    ? await Promise.all(profile.educations.map((e) => db.profile.count({ where: { ...visibles, id: { not: profile.id }, educations: { some: { schoolSlug: e.schoolSlug } } } })))
    : [];

  const similaires = await db.profile.findMany({
    where: {
      ...visibles,
      id: { not: profile.id },
      OR: [
        ...(profile.country ? [{ country: profile.country }] : []),
        { keywords: { some: { keywordId: { in: profile.keywords.map((k) => k.keywordId) } } } },
      ],
    },
    take: 3,
    include: { keywords: { include: { keyword: true } } },
  });

  return (
    <>
      <SiteHeader fil={profile.displayName} />

      <div className="wax-bg bg-primary-darker py-10 text-white lg:py-14">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-wrap items-center gap-5">
            <Avatar name={profile.displayName} photo={profile.photo} size="lg" tone="accent" />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-4xl font-extrabold leading-tight sm:text-5xl">{profile.displayName}</h1>
              <p className="mt-2 text-lg text-white/90">
                {[lieu, profile.headline ?? sectors.join(", ")].filter(Boolean).join(", ")}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {profile.officialTitle && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-sm font-bold text-ink"><BadgeCheck aria-hidden className="h-4 w-4" /> {profile.officialTitle}<span className="sr-only"> (titre vérifié par le HCBE)</span></span>
                )}
                <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">{TYPE_LABEL[profile.user.accountType]}</span>
                {profile.cvPublished && <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">CV publié</span>}
                {adherent && <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-primary-dark">Membre HCBE</span>}
                {profile.expertStatus === "APPROVED" && <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-primary-dark">Expert validé par le HCBE</span>}
                {profile.recommendations.length > 0 && (
                  <a href="#recommandations" className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold hover:bg-white/20">
                    <ThumbsUp aria-hidden className="h-3.5 w-3.5" /> Recommandé·e par {profile.recommendations.length} membre{profile.recommendations.length > 1 ? "s" : ""}
                  </a>
                )}
                <span className={`rounded-full px-3 py-1 text-sm ${profile.officialTitle ? "bg-white/10 font-semibold" : "bg-accent font-bold text-ink"}`}>
                  Membre depuis {fmtDate(profile.user.createdAt, { year: "numeric" })}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <ShareButtons url={`${SITE_URL}/communaute/membres/${profile.slug}`} title={profile.displayName} compact />
              {!isSelf && (
                <a href="#ecrire" className="whitespace-nowrap rounded bg-accent px-5 py-3 text-[0.95rem] font-bold text-ink hover:bg-accent-dark">
                  Écrire à {prenom}
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-10">
            <section>
              <h2 className="section-title mb-5 text-2xl">
                À <em>propos</em>
              </h2>
              <p className={`max-w-2xl whitespace-pre-line leading-relaxed ${profile.bio ? "text-ink" : "text-muted"}`}>{profile.bio || "Pas encore de présentation."}</p>
              {(infos.length > 0 || profile.website) && (
                <dl className="mt-5 grid max-w-2xl gap-x-6 gap-y-2 sm:grid-cols-[max-content_minmax(0,1fr)]">
                  {infos.map(([nom, valeur]) => (
                    <div key={nom} className="contents">
                      <dt className="font-bold text-ink">{nom}</dt>
                      <dd className="-mt-2 text-ink-2 sm:mt-0">{valeur}</dd>
                    </div>
                  ))}
                  {profile.website && /^https?:\/\//.test(profile.website) && (
                    <div className="contents">
                      <dt className="font-bold text-ink">Site web</dt>
                      <dd className="-mt-2 min-w-0 sm:mt-0">
                        <a href={profile.website} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-words font-bold text-primary underline underline-offset-4 hover:text-primary-dark">
                          {profile.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}<span className="sr-only"> (nouvel onglet)</span>
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              )}
              {voitCv && (
                <a href={profile.cvUrl!} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded border-2 border-primary px-5 font-bold text-primary hover:bg-primary hover:text-white">
                  <FileText aria-hidden className="h-4 w-4" /> Voir le CV<span className="sr-only"> (nouvel onglet)</span>
                </a>
              )}
              {allKeywords.length > 0 && (
                <div className="mt-4">
                  <KeywordChips keywords={allKeywords} />
                </div>
              )}
            </section>

            <section>
              <h2 className="section-title mb-5 text-2xl">
                {nbContenus} contenu{nbContenus > 1 ? "s" : ""} <em>publié{nbContenus > 1 ? "s" : ""}</em>
              </h2>
              {profile.contents.length === 0 ? (
                <p className="text-sm text-muted">Aucune publication pour l&apos;instant.</p>
              ) : (
                <ul className="border-t border-line">
                  {profile.contents.map((c) => (
                    <li key={c.id} className="border-b border-line py-4">
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-lg font-bold leading-snug">
                          <Link href={contentHref(c.type, c.slug)} className="hover:text-primary">{c.title}</Link>
                        </p>
                        {c.publishedAt && (
                          <p className="card-location mt-1">
                            {CONTENT_LABEL[c.type]}, le {fmtDate(c.publishedAt)}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {nbContenus > profile.contents.length && <p className="mt-3 text-sm text-muted">Les {profile.contents.length} plus récents sont affichés.</p>}
            </section>

            {profile.educations.length > 0 && (
              <section>
                <h2 className="section-title mb-5 text-2xl">
                  <em>Formation</em>
                </h2>
                <ul className="space-y-2 text-sm">
                  {profile.educations.map((e, i) => (
                    <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <GraduationCap aria-hidden className="h-4 w-4 text-primary" />
                      <span className="font-bold">{e.school}</span>
                      {(e.field || e.endYear) && <span className="text-ink-2">{[e.field, e.endYear ? `promo ${e.endYear}` : null].filter(Boolean).join(" · ")}</span>}
                      <Link href={`/communaute/anciens?ecole=${encodeURIComponent(e.schoolSlug)}`} className="text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                        {anciens[i] > 0 ? `${anciens[i]} autre${anciens[i] > 1 ? "s" : ""} ancien${anciens[i] > 1 ? "s" : ""}` : "Les anciens"}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <RecommendationsBlock
              items={profile.recommendations}
              profileId={profile.id}
              retour={profileHref(profile.slug)}
              mine={maReco}
              viewerConnected={Boolean(viewerId)}
              canRecommend={!isSelf}
              cible={prenom}
            />

            {profile.expertStatus === "APPROVED" && (
              <section className="bg-paper-2 p-6">
                <h2 className="section-title text-2xl">Compétences pour <em>le Bénin</em></h2>
                <p className="mt-2 text-sm">
                  <span className="font-bold">{profile.expertDomain}</span>
                  {expertModes(profile.expertModes).length > 0 && <span className="text-ink-2"> · {expertModes(profile.expertModes).map((m) => EXPERT_MODE_LABEL[m]).join(", ")}</span>}
                </p>
                {profile.expertPitch && <p className="mt-2 whitespace-pre-line text-sm text-ink-2">{profile.expertPitch}</p>}
              </section>
            )}

            {!isSelf && (
              <section id="ecrire" className="bg-primary-faint p-6">
                <h2 className="section-title text-2xl">Écrire à <em>{prenom}</em></h2>
                {viewerId ? (
                  <div className="mt-3"><RelayForm toProfileId={profile.id} label={`Envoyer à ${prenom}`} /></div>
                ) : (
                  <>
                    <p className="mt-2 text-sm text-ink-2">Le contact passe par un formulaire relais : l&apos;e-mail de {prenom} n&apos;est jamais affiché. Réservé aux membres connectés.</p>
                    <Link href={`/connexion?callbackUrl=${encodeURIComponent(profileHref(profile.slug))}`} className="mt-3 inline-block rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Se connecter pour écrire</Link>
                  </>
                )}
              </section>
            )}
            <p className="text-xs text-muted">
              Cette fiche est visible parce que son titulaire a choisi d&apos;apparaître dans l&apos;annuaire.
              Le contact passe par un formulaire relais : son e-mail n&apos;est jamais affiché.
            </p>
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6 text-center">
              <p className="font-display text-lg font-bold">Vous aussi, existez ici</p>
              <p className="mt-1 text-sm text-ink-2">Créez votre profil gratuit et publiez vos contenus.</p>
              <Link href="/inscription" className="mt-3 inline-block whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Créer mon profil
              </Link>
            </div>
            {similaires.length > 0 && (
              <div>
                <h3 className="section-title mb-4 text-xl">
                  Membres <em>similaires</em>
                </h3>
                <ul className="space-y-3 text-sm">
                  {similaires.map((m) => (
                    <li key={m.id} className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-light text-sm font-bold text-primary-dark">
                        {m.displayName[0]}
                      </span>
                      <div>
                        <Link href={profileHref(m.slug)} className="font-semibold hover:text-primary">{m.displayName}</Link>
                        <p className="card-location">
                          {[m.city, m.keywords.find((k) => k.keyword.family === "SECTOR")?.keyword.name].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <AdSlot slot="SIDE" section="communaute" />
          </aside>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
