import Link from "next/link";
import Image from "next/image";
import { metaPage } from "@/lib/seo";
import { simples, type Param } from "@/lib/params";
import { SiteHeader, SiteFooter, AdSlot, PageBanner } from "@/components/site/chrome";
import { EmptyState } from "@/components/site/content";
import { db } from "@/lib/db";
import { idsPersonnalites } from "@/lib/sans-accent";
import { liensPersonnalite } from "@/lib/personnalites";
import { typo } from "@/lib/typo";

export const metadata = metaPage("/magazine/beninois-qui-comptent", "Béninois qui comptent", "Musique, sport, sciences, affaires, politique : les personnalités béninoises qui font rayonner le pays.");

/* Béninois qui comptent (CDC §7.4) : personnalités de la table Celebrity,
   rédigées et validées par la rédaction. État vide tant que la liste se constitue. */

type Props = { searchParams: Promise<Partial<Record<"q" | "domaine", Param>>> };

export default async function CelebritesPage({ searchParams }: Props) {
  const sp = simples(await searchParams);
  const q = (sp.q ?? "").slice(0, 100);
  const domaine = sp.domaine ?? "";
  const filtre = Boolean(q || domaine);

  const where = {
    ...(q && { id: { in: await idsPersonnalites(q) } }),
    ...(domaine && { domain: domaine }),
  };
  const [items, total, domaines] = await Promise.all([
    db.celebrity.findMany({ where, orderBy: { name: "asc" }, take: 300 }),
    db.celebrity.count({ where }),
    db.celebrity.findMany({ where: { domain: { not: null } }, distinct: ["domain"], select: { domain: true }, orderBy: { domain: "asc" } }),
  ]);

  return (
    <>
      <SiteHeader />
      <PageBanner
        pre="Béninois qui"
        em="comptent"
        desc="Musique, sport, sciences, business, politique : les personnalités béninoises et d'origine béninoise qui font rayonner le pays. Fiches rédigées et validées par la rédaction."
      />

      <form action="/magazine/beninois-qui-comptent" className="border-b border-line bg-paper-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4">
          <input type="search" name="q" aria-label="Rechercher une personnalité" defaultValue={q} placeholder="Nom…" className="w-full rounded border border-line bg-paper px-3.5 py-2.5 text-base focus:border-primary focus:outline-none sm:w-64" />
          {domaines.length > 0 && (
            <select name="domaine" defaultValue={domaine} aria-label="Domaine" className="rounded border border-line bg-paper px-3.5 py-2.5 text-base">
              <option value="">Tous les domaines</option>
              {domaines.map((d) => <option key={d.domain!} value={d.domain!}>{d.domain}</option>)}
            </select>
          )}
          <button className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Rechercher</button>
        </div>
      </form>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <p className="mb-5 text-sm text-muted">
              <strong className="text-ink">{total}</strong> fiche{total > 1 ? "s" : ""}
              {filtre && <> — <Link href="/magazine/beninois-qui-comptent" className="font-bold text-primary hover:underline">tout afficher</Link></>}
            </p>

            {items.length === 0 ? (
              <EmptyState
                title={filtre ? "Aucune personnalité ne correspond à ces critères" : "Liste en cours de constitution"}
                text={filtre ? "Essayez un autre nom ou retirez le filtre." : "La rédaction prépare les premières fiches. Une personnalité fait rayonner le Bénin et mérite d'y figurer ? Proposez-la."}
                href={filtre ? "/magazine/beninois-qui-comptent" : "/contact"}
                cta={filtre ? "Tout afficher" : "Proposer une personnalité"}
              />
            ) : (
              <div className="grid items-start gap-4 sm:grid-cols-2">
                {items.map((p) => (
                  <article key={p.id} className="border border-line hover:border-primary">
                    {p.photo ? (
                      <div className="relative aspect-square bg-paper-2">
                        <Image src={p.photo} alt={p.name} fill unoptimized sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw" className="photo-cadree" />
                      </div>
                    ) : (
                      <div aria-hidden="true" className="flex h-24 items-center justify-center bg-primary-faint font-display text-4xl font-black text-primary">{p.name[0]}</div>
                    )}
                    <div className="p-4">
                      {p.domain && <span className="text-[0.8rem] font-semibold text-primary">{p.domain}</span>}
                      <h2 className="mt-1 font-display text-lg font-bold leading-tight">{p.name}</h2>
                      <Biographie texte={p.bio} />
                      <Liens raw={p.links} nom={p.name} />
                    </div>
                  </article>
                ))}
              </div>
            )}
            {total > items.length && <p className="mt-6 text-center text-sm text-muted">{items.length} affichées sur {total} — affinez avec la recherche.</p>}
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6">
              <h3 className="section-title text-xl">Proposer une <em>personnalité</em></h3>
              <p className="mt-2 text-sm text-ink-2">
                Un Béninois fait rayonner le pays et manque à la liste ? Écrivez à la rédaction : elle vérifie, rédige et publie.
              </p>
              <Link href="/contact" className="mt-3 inline-block whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Proposer
              </Link>
            </div>
            <AdSlot slot="SIDE" section="magazine" />
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

/* Une biographie longue est repliée ; « Lire la suite » la déplie sur place, sans JavaScript. */
function Biographie({ texte }: { texte: string | null }) {
  if (!texte) return null;
  const bio = typo(texte);
  if (bio.length <= 600) return <p className="mt-2 whitespace-pre-line text-base text-ink-2">{bio}</p>;
  return (
    <details className="group mt-2">
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="line-clamp-6 whitespace-pre-line text-base text-ink-2 group-open:line-clamp-none">{bio}</span>
        <span className="mt-1 inline-block py-2 text-sm font-bold text-primary group-open:hidden">Lire la suite</span>
        <span className="mt-1 hidden py-2 text-sm font-bold text-primary group-open:inline-block">Réduire</span>
      </summary>
    </details>
  );
}

function Liens({ raw, nom }: { raw: unknown; nom: string }) {
  const liens = liensPersonnalite(raw);
  if (!liens.length) return null;
  return (
    <ul aria-label={`En savoir plus sur ${nom}`} className="mt-3 border-t border-line pt-2 text-sm">
      {liens.map((l) => (
        <li key={l.url}>
          <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-block py-1.5 font-semibold text-primary underline underline-offset-2 hover:text-primary-dark">
            {l.label || new URL(l.url).host.replace(/^www\./, "")}<span className="sr-only"> (nouvel onglet)</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
