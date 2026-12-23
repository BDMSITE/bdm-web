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

export const metadata = metaPage("/communaute/entreprises", "Annuaire des entreprises", "L'annuaire des entreprises béninoises et de la diaspora, par pays et par secteur.");

/* Annuaire des entreprises (CDC §7.5) : comptes COMPANY actifs et visibles
   dans l'annuaire. Filtres GET (q, pays), compteur réel, état vide honnête. */

const SECTION = "/communaute/entreprises";
const SELECT = "rounded border border-line bg-paper px-3.5 py-2.5 text-base";

type Props = { searchParams: Promise<Partial<Record<"q" | "pays" | "page", Param>>> };

export default async function EntreprisesPage({ searchParams }: Props) {
  const sp = simples(await searchParams);
  const q = sp.q ?? "";
  const pays = sp.pays ?? "";
  const filtre = Boolean(q || pays);
  const page = pageParam(sp.page);

  const [{ items, total }, countries] = await Promise.all([
    listProfiles({ accountType: "COMPANY", q, country: pays, take: 30, skip: (page - 1) * 30 }),
    db.profile.findMany({
      where: await publicProfileWhere({ user: { status: "ACTIVE", accountType: "COMPANY" }, country: { not: null } }),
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
        em="entreprises"
        desc="Les entreprises béninoises et de la diaspora inscrites sur le site : elles se présentent, publient leurs actualités et recrutent directement."
      >
        <Link href="/inscription" className="whitespace-nowrap rounded bg-accent px-5 py-3 text-[0.95rem] font-bold text-ink hover:bg-accent-dark">
          Inscrire mon entreprise
        </Link>
        <Link href="/emploi/recruteurs" className="whitespace-nowrap rounded border-2 border-white/70 px-5 py-2.5 text-[0.95rem] font-bold text-white hover:border-accent hover:text-accent">
          Espace recruteur
        </Link>
      </PageBanner>

      <form action={SECTION} className="border-b border-line bg-paper-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4">
          <input type="search" name="q" aria-label="Rechercher une entreprise" defaultValue={q} placeholder="Nom, secteur, ville…" className="w-full rounded border border-line bg-paper px-3.5 py-2.5 text-base focus:border-primary focus:outline-none sm:w-64" />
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
              <strong className="text-ink">{total}</strong> entreprise{total > 1 ? "s" : ""}
              {filtre && <> — <Link href={SECTION} className="font-bold text-primary hover:underline">tout afficher</Link></>}
            </p>

            {items.length === 0 ? (
              <EmptyState
                title={filtre ? "Aucune entreprise ne correspond à ces critères" : "Aucune entreprise inscrite pour l'instant"}
                text={filtre ? "Essayez d'autres mots ou retirez un filtre." : "Les entreprises apparaissent ici dès que leur compte est validé. Vous dirigez une entreprise béninoise ou de la diaspora ? Inscrivez-la gratuitement."}
                href={filtre ? SECTION : "/inscription"}
                cta={filtre ? "Tout afficher" : "Inscrire mon entreprise"}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((e) => {
                  const sectors = e.keywords.filter((k) => k.keyword.family === "SECTOR").map((k) => k.keyword.name);
                  if (e.company?.sector && !sectors.includes(e.company.sector)) sectors.unshift(e.company.sector);
                  return (
                    <article key={e.id} className="flex h-full flex-col bg-paper-2 p-5 transition-colors hover:bg-primary-faint">
                      <div className="flex items-center gap-3">
                        <Avatar name={e.displayName} photo={e.photo} />
                        <div className="min-w-0">
                          <h2 className="font-bold leading-tight">
                            <Link href={profileHref(e.slug)} className="hover:text-primary">{e.displayName}</Link>
                          </h2>
                          {e.headline && <p className="truncate text-sm text-ink-2">{e.headline}</p>}
                          <p className="card-location mt-0.5">{[e.city, e.country].filter(Boolean).join(" · ")}</p>
                        </div>
                      </div>
                      {sectors.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {sectors.map((s) => (
                            <span key={s} className="rounded-full border border-line bg-paper-2 px-2 py-0.5 text-[0.8rem] font-semibold text-ink-2">{s}</span>
                          ))}
                        </div>
                      )}
                      {e.company?.size && <p className="mt-2 text-xs text-muted">{e.company.size}</p>}
                      {e.publishedCount > 0 && (
                        <p className="mt-auto pt-2 text-xs text-muted">{e.publishedCount} contenu{e.publishedCount > 1 ? "s" : ""} publié{e.publishedCount > 1 ? "s" : ""}</p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
            <Pagination page={page} total={total} perPage={30} href={lienPage} />
          </div>

          <aside className="space-y-8">
            <div className="bg-paper-2 p-6">
              <h3 className="section-title text-xl">Recruter <em>ici</em></h3>
              <p className="mt-2 text-sm text-ink-2">Déposez vos offres d&apos;emploi et de stage ; les candidatures passent par le site, votre e-mail reste caché.</p>
              <Link href="/emploi/recruteurs" className="mt-3 inline-block whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                Espace recruteur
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
