import Link from "next/link";
import { metaPage } from "@/lib/seo";
import { SiteHeader, SiteFooter, SectionTitle, AdSlot, PageBanner, LangSwitch } from "@/components/site/chrome";
import { ContentCard, ContentList } from "@/components/site/content";
import { listContents, listCountries } from "@/lib/content";
import { Pagination, pageHref, pageParam, versDernierePage } from "@/components/site/pagination";
import { simples, type Param } from "@/lib/params";

export const metadata = metaPage("/memoire", "Mémoire & racines", "Lieux de mémoire, histoire et nationalité : repères pour les afrodescendants et tous les Béninois.", { fr: "/memoire", en: "/en/roots" });

/* Mémoire & racines (CDC §7.11) : lieux de mémoire en base, guide factuel sur
   la nationalité des afrodescendants (démarches sur le portail officiel). */

const ETAPES = [
  { t: "Vérifier son éligibilité", d: "Avoir un ascendant subsaharien déporté hors d'Afrique dans le cadre de la traite." },
  { t: "Constituer le dossier", d: "Preuves d'ascendance acceptées par l'administration béninoise (actes, généalogie documentée, tests reconnus)." },
  { t: "Déposer la demande", d: "En ligne, sur le portail officiel mis en place par l'État béninois." },
  { t: "Obtenir la reconnaissance", d: "Attestation de nationalité puis pièces d'identité, selon la procédure officielle." },
];

const PAR_PAGE = 30;
const CHAMP = "h-12 rounded border border-line bg-paper px-3.5 text-base focus:border-primary focus:outline-none";

export default async function MemoirePage({ searchParams }: { searchParams: Promise<Partial<Record<"q" | "pays" | "page", Param>>> }) {
  const sp = simples(await searchParams);
  const page = pageParam(sp.page);
  const filtre = Boolean(sp.q || sp.pays);
  const [{ items, total }, pays] = await Promise.all([
    listContents({ types: ["MEMORY_PLACE"], q: sp.q, country: sp.pays, take: PAR_PAGE, skip: (page - 1) * PAR_PAGE }),
    listCountries(["MEMORY_PLACE"]),
  ]);
  const lienPage = pageHref("/memoire", { q: sp.q, pays: sp.pays });
  versDernierePage(page, total, PAR_PAGE, lienPage);

  return (
    <>
      <SiteHeader />
      <PageBanner
        ton="jaune"
        pre="Mémoire &"
        em="racines"
        desc="Pour les afrodescendants en quête d'origines et pour tous les Béninois : lieux de mémoire, itinéraires et repères pratiques, documentés et relus avant publication."
      >
        <LangSwitch fr="/memoire" en="/en/roots" current="fr" />
      </PageBanner>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-10">
            <section>
              <SectionTitle pre="Les lieux de" em="mémoire" />
              {(total > 0 || filtre) && (
                <form action="/memoire" className="mb-5 flex flex-wrap items-center gap-3">
                  <input type="search" name="q" defaultValue={sp.q ?? ""} aria-label="Rechercher un lieu de mémoire" placeholder="Lieu, ville…" className={`${CHAMP} w-full sm:w-64`} />
                  {pays.length > 1 && (
                    <select name="pays" defaultValue={sp.pays ?? ""} aria-label="Pays" className={CHAMP}>
                      <option value="">Tous les pays</option>
                      {pays.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  )}
                  <button className="h-12 rounded bg-primary px-6 font-bold text-white hover:bg-primary-dark">Rechercher</button>
                  <Link href="/?carte=memoire#carte" className="inline-flex min-h-11 items-center font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark sm:ml-auto">Voir sur la carte</Link>
                  <p className="w-full text-ink-2"><strong className="text-ink">{total}</strong> lieu{total > 1 ? "x" : ""}{filtre && <>, <Link href="/memoire" className="font-bold text-primary underline underline-offset-4">tout afficher</Link></>}</p>
                </form>
              )}
              {items.length > 0 ? (
                <div className="grid gap-6 sm:grid-cols-2">
                  {items.map((lieu) => <ContentCard key={lieu.id} item={lieu} label={false} />)}
                </div>
              ) : (
                <ContentList
                  items={items}
                  empty={filtre ? { title: "Aucun lieu ne correspond à ces critères", text: "Essayez un autre mot ou retirez un filtre.", href: "/memoire", cta: "Tout afficher" } : { title: "Les lieux de mémoire sont en cours de documentation", text: "Chaque lieu sera publié avec ses sources, après relecture par la rédaction." }}
                />
              )}
              <Pagination page={page} total={total} perPage={PAR_PAGE} href={lienPage} />
            </section>

            <section>
              <SectionTitle pre="Devenir Béninois·e : la" em="nationalité" />
              <p className="leading-relaxed text-ink-2">
                Le Bénin a adopté en 2024 une loi reconnaissant la nationalité béninoise aux personnes
                afrodescendantes dont un ancêtre a été déporté par la traite. La demande se fait en ligne,
                sur le <a href="https://myafroorigins.bj" target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline underline-offset-4 hover:text-primary-dark">portail officiel My Afro Origins</a>. Les informations ci-dessous sont un repère ;
                seules les démarches officielles font foi.
              </p>
              <ol className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {ETAPES.map((s, i) => (
                  <li key={s.t} className="bg-paper-2 p-5">
                    <span aria-hidden className="font-script text-3xl leading-none text-primary">{i + 1}</span>
                    <h3 className="mt-1 font-bold leading-tight">{s.t}</h3>
                    <p className="mt-1 text-sm text-ink-2">{s.d}</p>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6">
              <h3 className="section-title text-xl">Retrouver ses <em>racines</em></h3>
              <p className="mt-2 text-sm text-ink-2">
                Un annuaire de professionnels vérifiés (généalogistes, historiens, juristes) est en préparation.
                En attendant, la rédaction répond via le formulaire de contact.
              </p>
              <Link href="/contact" className="mt-3 inline-block rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Écrire à la rédaction
              </Link>
            </div>
            <AdSlot slot="SIDE" section="memoire" />
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
