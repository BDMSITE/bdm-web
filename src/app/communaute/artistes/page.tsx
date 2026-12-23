import Link from "next/link";
import { Pagination, pageHref, pageParam, versDernierePage } from "@/components/site/pagination";
import { metaPage } from "@/lib/seo";
import { simples, type Param } from "@/lib/params";
import { SiteHeader, SiteFooter, AdSlot, PageBanner } from "@/components/site/chrome";
import { Avatar } from "@/components/site/avatar";
import { EmptyState } from "@/components/site/content";
import { db } from "@/lib/db";
import { listProfiles, publicProfileWhere } from "@/lib/content";
import { profileHref } from "@/lib/routes";

export const metadata = metaPage("/communaute/artistes", "Artistes & groupes", "Musiciens, danseurs, plasticiens, groupes : l'annuaire des artistes béninois et d'origine béninoise.");

/* Annuaire des artistes et groupes (CDC §7.5) : comptes ARTIST actifs et visibles
   dans l'annuaire. Filtres GET (q, pays), compteur réel, état vide honnête. */

const SECTION = "/communaute/artistes";
const SELECT = "rounded border border-line bg-paper px-3.5 py-2.5 text-base";

type Props = { searchParams: Promise<Partial<Record<"q" | "pays" | "page", Param>>> };

export default async function ArtistesPage({ searchParams }: Props) {
  const sp = simples(await searchParams);
  const q = sp.q ?? "";
  const pays = sp.pays ?? "";
  const filtre = Boolean(q || pays);
  const page = pageParam(sp.page);

  const [{ items, total }, countries] = await Promise.all([
    listProfiles({ accountType: "ARTIST", q, country: pays, take: 30, skip: (page - 1) * 30 }),
    db.profile.findMany({
      where: await publicProfileWhere({ user: { status: "ACTIVE", accountType: "ARTIST" }, country: { not: null } }),
      distinct: ["country"],
      select: { country: true },
      orderBy: { country: "asc" },
    }),
  ]);

  const lienPage = pageHref(SECTION, { q, pays });
  versDernierePage(page, total, 30, lienPage);

  return (
    <>
      <SiteHeader />
      <PageBanner
        pre="Artistes &"
        em="groupes"
        desc="Musiciens, danseurs, plasticiens, comédiens, groupes : les artistes béninois et d'origine béninoise inscrits sur le site présentent leur travail et annoncent leurs dates."
      >
        <Link href="/inscription" className="whitespace-nowrap rounded bg-accent px-5 py-3 text-[0.95rem] font-bold text-ink hover:bg-accent-dark">
          Créer ma fiche artiste
        </Link>
        <Link href="/agenda" className="whitespace-nowrap rounded border-2 border-white/70 px-5 py-2.5 text-[0.95rem] font-bold text-white hover:border-accent hover:text-accent">
          Voir l&apos;agenda
        </Link>
      </PageBanner>

      <form action={SECTION} className="border-b border-line bg-paper-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4">
          <input type="search" name="q" aria-label="Rechercher un artiste ou un groupe" defaultValue={q} placeholder="Nom, discipline, ville…" className="w-full rounded border border-line bg-paper px-3.5 py-2.5 text-base focus:border-primary focus:outline-none sm:w-64" />
          {countries.length > 0 && (
            <select name="pays" defaultValue={pays} aria-label="Pays" className={SELECT}>
              <option value="">Tous les pays</option>
              {countries.map((c) => <option key={c.country!} value={c.country!}>{c.country}</option>)}
            </select>
          )}
          <button className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Rechercher</button>
          <Link href="/#carte" className="ml-auto whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">Voir sur la carte</Link>
        </div>
      </form>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <p className="mb-5 text-sm text-muted">
              <strong className="text-ink">{total}</strong> artiste{total > 1 ? "s" : ""} / groupe{total > 1 ? "s" : ""}
              {filtre && <> — <Link href={SECTION} className="font-bold text-primary hover:underline">tout afficher</Link></>}
            </p>

            {items.length === 0 ? (
              <EmptyState
                title={filtre ? "Aucun artiste ne correspond à ces critères" : "Aucun artiste inscrit pour l'instant"}
                text={filtre ? "Essayez d'autres mots ou retirez un filtre." : "Les fiches apparaissent ici dès que le compte artiste est validé. Vous êtes artiste ou membre d'un groupe ? Créez votre fiche gratuitement."}
                href={filtre ? SECTION : "/inscription"}
                cta={filtre ? "Tout afficher" : "Créer ma fiche artiste"}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((a) => {
                  const sectors = a.keywords.filter((k) => k.keyword.family === "SECTOR").map((k) => k.keyword.name);
                  return (
                    <article key={a.id} className="flex h-full flex-col bg-paper-2 p-5 transition-colors hover:bg-primary-faint">
                      <div className="flex items-center gap-3">
                        <Avatar name={a.displayName} photo={a.photo} />
                        <div className="min-w-0">
                          <h2 className="font-bold leading-tight">
                            <Link href={profileHref(a.slug)} className="hover:text-primary">{a.displayName}</Link>
                          </h2>
                          {(a.artist?.discipline || a.headline) && <p className="truncate text-sm text-ink-2">{a.artist?.discipline ?? a.headline}</p>}
                          <p className="card-location mt-0.5">{[a.city, a.country].filter(Boolean).join(" · ")}</p>
                        </div>
                      </div>
                      {sectors.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {sectors.map((s) => (
                            <span key={s} className="rounded-full border border-line bg-paper-2 px-2 py-0.5 text-[0.8rem] font-semibold text-ink-2">{s}</span>
                          ))}
                        </div>
                      )}
                      {a.publishedCount > 0 && (
                        <p className="mt-auto pt-2 text-xs text-muted">{a.publishedCount} contenu{a.publishedCount > 1 ? "s" : ""} publié{a.publishedCount > 1 ? "s" : ""}</p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
            <Pagination page={page} total={total} perPage={30} href={lienPage} />
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6 text-center">
              <p className="font-display text-lg font-bold">Une date à annoncer ?</p>
              <p className="mt-1 text-sm text-ink-2">Concert, exposition, spectacle : publiez-la dans l&apos;agenda.</p>
              <Link href="/publier?type=EVENT" className="mt-3 inline-block whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Publier un événement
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
