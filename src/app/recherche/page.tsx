import Link from "next/link";
import type { Metadata } from "next";
import type { ContentType } from "@prisma/client";
import { SiteHeader, SiteFooter, AdSlot, PageBanner } from "@/components/site/chrome";
import { PAR_PAGE, search } from "@/lib/search";
import { pageParam, simples, type Param } from "@/lib/params";
import { Pagination, pageHref, versDernierePage } from "@/components/site/pagination";
import { CONTENT_LABEL, contentHref, profileHref } from "@/lib/routes";

/* Les résultats de recherche ne sont pas des pages à indexer. */
export const metadata: Metadata = { title: "Recherche", robots: { index: false } };

const TYPE_COMPTE: Record<string, string> = { MEMBER: "Membre", COMPANY: "Entreprise", ASSOCIATION: "Association", ARTIST: "Artiste" };

/* Recherche globale (CDC §7.15) : facettes par type + membres.
   Meilisearch si disponible, sinon Postgres (voir src/lib/search.ts). */

type Props = { searchParams: Promise<Partial<Record<"q" | "type" | "page", Param>>> };

const PLURIEL: Record<ContentType, string> = {
  ARTICLE: "Articles",
  MEMBER_ARTICLE: "Articles des membres",
  JOB: "Offres d'emploi",
  INTERNSHIP: "Stages",
  EVENT: "Événements",
  CLASSIFIED: "Annonces",
  PLACE: "Adresses",
  DEAL: "Bons plans",
  HELP_REQUEST: "Entraide",
  MEMORY_PLACE: "Lieux de mémoire",
};

export default async function RecherchePage({ searchParams }: Props) {
  const sp = simples(await searchParams);
  const query = (sp.q ?? "").slice(0, 100);
  const type = sp.type;
  const typeParam = type === "PROFILE" ? "PROFILE" : type && Object.hasOwn(CONTENT_LABEL, type) ? (type as ContentType) : undefined;
  const page = pageParam(sp.page);

  const r = query ? await search(query, typeParam, page) : null;
  /* Résultats du filtre choisi (pages) et de la recherche entière (pastille « Tout »). */
  const trouves = !r ? 0 : typeParam === "PROFILE" ? r.profiles.total : r.contents.total;
  const tout = r ? Object.values(r.contents.facets).reduce((a, b) => a + b, 0) + r.profiles.total : 0;
  const total = typeParam ? trouves : tout;
  const lienPage = pageHref("/recherche", { q: query, type: typeParam });
  if (r && trouves > 0) versDernierePage(page, trouves, PAR_PAGE, lienPage);
  const href = (t?: string) => `/recherche?q=${encodeURIComponent(query)}${t ? `&type=${t}` : ""}`;

  const chips = r
    ? [
        { label: `Tout (${tout})`, href: href(), active: !typeParam },
        ...Object.entries(r.contents.facets).map(([t, n]) => ({ label: `${PLURIEL[t as ContentType] ?? t} (${n})`, href: href(t), active: typeParam === t })),
        ...(r.profiles.total || typeParam === "PROFILE" ? [{ label: `Membres (${r.profiles.total})`, href: href("PROFILE"), active: typeParam === "PROFILE" }] : []),
      ]
    : [];

  return (
    <>
      <SiteHeader />
      <PageBanner pre="Rechercher" em="partout" desc="Un article, une offre, un membre, une association, une adresse, un événement, un lieu de mémoire.">
        <form action="/recherche" className="flex w-full max-w-2xl gap-2">
          <input
            type="search"
            name="q"
            aria-label="Votre recherche"
            defaultValue={query}
            placeholder="Un métier, une ville, un nom…"
            autoFocus={!query}
            className="h-13 min-w-0 flex-1 rounded bg-white px-4 text-lg text-ink placeholder:text-muted focus:outline-none"
          />
          <button className="h-13 rounded bg-accent px-5 font-bold text-ink hover:bg-accent-dark sm:px-7">Rechercher</button>
        </form>
      </PageBanner>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            {!r && <p className="text-sm text-muted">Saisissez un mot pour lancer la recherche.</p>}

            {r && (
              <>
                <div className="mb-5 flex flex-wrap items-center gap-2">
                  {chips.map((c) => (
                    <Link
                      key={c.href}
                      href={c.href}
                      className={
                        c.active
                          ? "whitespace-nowrap rounded-full bg-primary px-4 py-2 text-[0.95rem] font-bold text-white"
                          : "whitespace-nowrap rounded-full border border-line px-4 py-2 text-[0.95rem] font-semibold text-ink-2 hover:border-primary hover:text-primary"
                      }
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>

                {total === 0 && (
                  <p className="text-sm text-muted">Aucun résultat pour « {query} ». Essayez un autre mot ou une ville.</p>
                )}

                <ul className="border-t border-line empty:hidden">
                  {r.profiles.hits.map((p) => (
                    <li key={p.id} className="group relative border-b border-line py-5">
                      <h2 className="font-display text-xl font-extrabold leading-snug group-hover:text-primary">
                        <Link href={profileHref(p.slug)} className="after:absolute after:inset-0">{p.displayName}</Link>
                      </h2>
                      <p className="card-location mt-1.5">{[TYPE_COMPTE[p.accountType] ?? "Membre", p.city, p.country].filter(Boolean).join(" · ")}</p>
                    </li>
                  ))}
                  {!typeParam && page === 1 && r.profiles.total > r.profiles.hits.length && (
                    <li className="border-b border-line py-3">
                      <Link href={href("PROFILE")} className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4 hover:text-primary-dark">Voir les {r.profiles.total} membres trouvés</Link>
                    </li>
                  )}
                  {r.contents.hits.map((c) => (
                    <li key={c.id} className="group relative border-b border-line py-5">
                      <h2 className="text-balance font-display text-xl font-extrabold leading-snug group-hover:text-primary">
                        <Link href={contentHref(c.type, c.slug)} className="after:absolute after:inset-0">{c.title}</Link>
                      </h2>
                      {c.excerpt && <p className="mt-1.5 line-clamp-2 max-w-[65ch] leading-relaxed text-ink-2">{c.excerpt}</p>}
                      <p className="card-location mt-1.5">{[CONTENT_LABEL[c.type], c.city, c.country].filter(Boolean).join(" · ")}</p>
                    </li>
                  ))}
                </ul>
                <Pagination page={page} total={trouves} perPage={PAR_PAGE} href={lienPage} />
              </>
            )}
          </div>
          <aside className="space-y-8"><AdSlot slot="SIDE" section="recherche" /></aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
