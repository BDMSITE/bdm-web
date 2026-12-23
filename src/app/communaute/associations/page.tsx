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

export const metadata = metaPage("/communaute/associations", "Annuaire des associations", "L'annuaire des associations béninoises dans le monde, par pays et par ville.");

/* Annuaire des associations (CDC §7.5) : comptes ASSOCIATION actifs et visibles
   dans l'annuaire. Filtres GET (q, pays), compteur réel, état vide honnête. */

const SECTION = "/communaute/associations";
const SELECT = "rounded border border-line bg-paper px-3.5 py-2.5 text-base";

type Props = { searchParams: Promise<Partial<Record<"q" | "pays" | "page", Param>>> };

export default async function AssociationsPage({ searchParams }: Props) {
  const sp = simples(await searchParams);
  const q = sp.q ?? "";
  const pays = sp.pays ?? "";
  const filtre = Boolean(q || pays);
  const page = pageParam(sp.page);

  const [{ items, total }, countries] = await Promise.all([
    listProfiles({ accountType: "ASSOCIATION", q, country: pays, take: 30, skip: (page - 1) * 30 }),
    db.profile.findMany({
      where: await publicProfileWhere({ user: { status: "ACTIVE", accountType: "ASSOCIATION" }, country: { not: null } }),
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
        pre="Toutes les"
        em="associations"
        desc="Les associations béninoises actives dans le monde : culturelles, étudiantes, sportives, humanitaires. Chaque association gère sa fiche et publie ses événements."
      >
        <Link href="/inscription" className="whitespace-nowrap rounded bg-accent px-5 py-3 text-[0.95rem] font-bold text-ink hover:bg-accent-dark">
          Référencer mon association
        </Link>
      </PageBanner>

      <form action={SECTION} className="border-b border-line bg-paper-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4">
          <input type="search" name="q" aria-label="Rechercher une association" defaultValue={q} placeholder="Nom, objet, ville…" className="w-full rounded border border-line bg-paper px-3.5 py-2.5 text-base focus:border-primary focus:outline-none sm:w-64" />
          {countries.length > 0 && (
            <select name="pays" defaultValue={pays} aria-label="Pays" className={SELECT}>
              <option value="">Tous les pays</option>
              {countries.map((c) => <option key={c.country!} value={c.country!}>{c.country}</option>)}
            </select>
          )}
          <button className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Rechercher</button>
          <Link href="/?carte=associations#carte" className="ml-auto whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">Voir sur la carte</Link>
        </div>
      </form>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <p className="mb-5 text-sm text-muted">
              <strong className="text-ink">{total}</strong> association{total > 1 ? "s" : ""}
              {filtre && <> — <Link href={SECTION} className="font-bold text-primary hover:underline">tout afficher</Link></>}
            </p>

            {items.length === 0 ? (
              <EmptyState
                title={filtre ? "Aucune association ne correspond à ces critères" : "Aucune association référencée pour l'instant"}
                text={filtre ? "Essayez d'autres mots ou retirez un filtre." : "Les associations apparaissent ici dès que leur compte est validé. Vous animez une association béninoise ? Référencez-la gratuitement."}
                href={filtre ? SECTION : "/inscription"}
                cta={filtre ? "Tout afficher" : "Référencer mon association"}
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
                          {a.headline && <p className="truncate text-sm text-ink-2">{a.headline}</p>}
                          <p className="card-location mt-0.5">{[a.city, a.country].filter(Boolean).join(" · ")}</p>
                        </div>
                      </div>
                      {a.association?.purpose && <p className="mt-3 line-clamp-2 text-sm text-ink-2">{a.association.purpose}</p>}
                      {sectors.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {sectors.map((s) => (
                            <span key={s} className="rounded-full border border-line bg-paper-2 px-2 py-0.5 text-[0.8rem] font-semibold text-ink-2">{s}</span>
                          ))}
                        </div>
                      )}
                      <p className="mt-auto pt-2 text-xs text-muted">
                        {[
                          a.association?.foundedYear ? `Depuis ${a.association.foundedYear}` : null,
                          a.publishedCount > 0 ? `${a.publishedCount} contenu${a.publishedCount > 1 ? "s" : ""} publié${a.publishedCount > 1 ? "s" : ""}` : null,
                        ].filter(Boolean).join(" · ")}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
            <Pagination page={page} total={total} perPage={30} href={lienPage} />
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6 text-center">
              <p className="font-display text-lg font-bold">Votre association a un événement ?</p>
              <p className="mt-1 text-sm text-ink-2">Publiez-le dans l&apos;agenda : il est en ligne aussitôt.</p>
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
