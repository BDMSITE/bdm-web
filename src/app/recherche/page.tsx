import Link from "next/link";
import type { Metadata } from "next";
import type { ContentType } from "@prisma/client";
import { SiteHeader, SiteFooter, AdSlot, PageBanner } from "@/components/site/chrome";
import { search } from "@/lib/search";
import { CONTENT_LABEL, contentHref, profileHref } from "@/lib/routes";

export const metadata: Metadata = { title: "Recherche" };

/* Recherche globale (CDC §7.15) : facettes par type + membres.
   Meilisearch si disponible, sinon Postgres (voir src/lib/search.ts). */

type Props = { searchParams: Promise<{ q?: string; type?: string }> };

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
  const { q = "", type } = await searchParams;
  const query = q.trim();
  const typeParam = type === "PROFILE" ? "PROFILE" : type && type in CONTENT_LABEL ? (type as ContentType) : undefined;

  const r = query ? await search(query, typeParam) : null;
  const total = r ? r.contents.total + r.profiles.total : 0;
  const href = (t?: string) => `/recherche?q=${encodeURIComponent(query)}${t ? `&type=${t}` : ""}`;

  const chips = r
    ? [
        { label: `Tout (${Object.values(r.contents.facets).reduce((a, b) => a + b, 0) + (typeParam ? 0 : r.profiles.total)})`, href: href(), active: !typeParam },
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
                      <p className="card-location mt-1.5">{["Membre", p.city, p.country].filter(Boolean).join(" · ")}</p>
                    </li>
                  ))}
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
              </>
            )}
            <p className="mt-3 text-xs text-muted">
              {r?.engine === "meilisearch"
                ? "Recherche propulsée par Meilisearch : tolérance aux fautes et résultats instantanés."
                : "Recherche sur la base de données du site."}
            </p>
          </div>
          <aside className="space-y-8"><AdSlot slot="SIDE" section="recherche" /></aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
