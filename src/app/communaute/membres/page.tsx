import Link from "next/link";
import { Pagination, pageHref, pageParam, versDernierePage } from "@/components/site/pagination";
import { metaPage } from "@/lib/seo";
import { simples, type Param } from "@/lib/params";
import type { Prisma } from "@prisma/client";
import { SiteHeader, SiteFooter, AdSlot, AlertsBox, PageBanner } from "@/components/site/chrome";
import { Avatar } from "@/components/site/avatar";
import { db } from "@/lib/db";
import { profileHref } from "@/lib/routes";
import { BadgeCheck } from "lucide-react";
import { adhesionProposee, adherentsParmi } from "@/lib/adhesion";
import { publicProfileWhere } from "@/lib/content";
import { idsProfils } from "@/lib/sans-accent";

export const metadata = metaPage("/communaute/membres", "Annuaire des membres", "L'annuaire des Béninois du monde : trouvez un membre par nom, métier, pays ou ville.");

/* Annuaire des membres (CDC §7.5) — profils actifs en base, filtres
   nom / pays / secteur, index A–Z. */

const ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const PAGE = 24;

type Props = { searchParams: Promise<Partial<Record<"q" | "pays" | "secteur" | "lettre" | "page", Param>>> };

export default async function MembresPage({ searchParams }: Props) {
  const sp = simples(await searchParams);
  const q = sp.q ?? "";
  const pays = sp.pays ?? "";
  const secteur = sp.secteur ?? "";
  const lettre = sp.lettre?.toUpperCase().slice(0, 1) ?? "";

  const visibles = await publicProfileWhere();
  const where: Prisma.ProfileWhereInput = {
    ...visibles,
    ...(q && { id: { in: await idsProfils(q) } }),
    ...(pays && { country: pays }),
    ...(secteur && { keywords: { some: { keyword: { slug: secteur, family: "SECTOR" } } } }),
    ...(lettre && { displayName: { startsWith: lettre, mode: "insensitive" } }),
  };

  const page = pageParam(sp.page);
  const [membres, total, pays_, secteurs] = await Promise.all([
    db.profile.findMany({
      where,
      orderBy: { displayName: "asc" },
      take: PAGE,
      skip: (page - 1) * PAGE,
      include: { user: { select: { accountType: true } }, keywords: { include: { keyword: true } }, _count: { select: { recommendations: { where: { status: "PUBLISHED" } } } } },
    }),
    db.profile.count({ where }),
    db.profile.findMany({ where: { ...visibles, country: { not: null } }, distinct: ["country"], select: { country: true }, orderBy: { country: "asc" } }),
    db.keyword.findMany({ where: { family: "SECTOR" }, orderBy: { name: "asc" } }),
  ]);

  versDernierePage(page, total, PAGE, pageHref("/communaute/membres", { q, pays, secteur, lettre }));
  const adherents = (await adhesionProposee()) ? await adherentsParmi(membres.map((m) => m.userId)) : new Set<string>();

  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ q, pays, secteur, lettre, ...patch });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `/communaute/membres${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <SiteHeader />

      <PageBanner
        pre="Tous les"
        em="membres"
        desc="La diaspora béninoise et les Béninois du pays, par ville et par secteur. Inscrivez-vous gratuitement pour apparaître dans l'annuaire et publier."
      />

      <form action="/communaute/membres" className="border-b border-line bg-paper-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-4">
          <input
            type="search"
            name="q"
            aria-label="Rechercher un membre"
            defaultValue={q}
            placeholder="Nom, profession, ville…"
            className="w-full rounded border border-line bg-paper px-3.5 py-2.5 text-base focus:border-primary focus:outline-none sm:w-64"
          />
          <select name="pays" defaultValue={pays} aria-label="Pays" className="rounded border border-line bg-paper px-3.5 py-2.5 text-base">
            <option value="">Tous les pays</option>
            {pays_.map((p) => (
              <option key={p.country!} value={p.country!}>{p.country}</option>
            ))}
          </select>
          <select name="secteur" defaultValue={secteur} aria-label="Secteur" className="rounded border border-line bg-paper px-3.5 py-2.5 text-base">
            <option value="">Tous les secteurs</option>
            {secteurs.map((s) => (
              <option key={s.slug} value={s.slug}>{s.name}</option>
            ))}
          </select>
          <button className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
            Rechercher
          </button>
          <Link href="/communaute/anciens" className="ml-auto whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
            Anciens élèves &amp; promotions
          </Link>
          <Link href="/#carte" className="whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
            Voir sur la carte
          </Link>
        </div>
      </form>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            <p className="mb-3 text-ink-2">
              <strong className="text-ink">{total.toLocaleString("fr-FR")}</strong> membre{total > 1 ? "s" : ""}
            </p>
            <div className="mb-5 flex flex-wrap items-center gap-0.5">
              {ALPHA.map((l) => (
                <Link
                  key={l}
                  href={qs({ lettre: lettre === l ? "" : l })}
                  aria-current={lettre === l ? "true" : undefined}
                  className={`flex h-10 w-10 items-center justify-center rounded text-base font-bold sm:w-[1.75rem] ${
                    lettre === l ? "bg-primary text-white" : "text-ink-2 hover:bg-primary hover:text-white"
                  }`}
                >
                  {l}
                </Link>
              ))}
            </div>

            {membres.length === 0 && (
              <p className="border border-line p-6 text-center text-sm text-muted">
                Aucun membre ne correspond à ces critères.{" "}
                <Link href="/communaute/membres" className="font-bold text-primary hover:underline">Réinitialiser</Link>
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {membres.map((m) => {
                const sectors = m.keywords.filter((k) => k.keyword.family === "SECTOR").map((k) => k.keyword.name);
                const afro = m.keywords.some((k) => k.keyword.slug === "afrodescendants");
                return (
                  <article key={m.id} className="bg-paper-2 p-5 transition-colors hover:bg-primary-faint">
                    <div className="flex items-center gap-3">
                      <Avatar name={m.displayName} photo={m.photo} />
                      <div className="min-w-0">
                        <h2 className="font-bold leading-tight">
                          <Link href={profileHref(m.slug)} className="hover:text-primary">{m.displayName}</Link>
                        </h2>
                        {m.headline && <p className="truncate text-sm text-ink-2">{m.headline}</p>}
                        <p className="card-location mt-0.5">{[m.city, m.country].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {m.officialTitle && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.8rem] font-bold text-ink"><BadgeCheck aria-hidden className="h-3.5 w-3.5" /> {m.officialTitle}</span>
                      )}
                      {sectors.map((s) => (
                        <span key={s} className="rounded-full border border-line bg-paper-2 px-2 py-0.5 text-[0.8rem] font-semibold text-ink-2">{s}</span>
                      ))}
                      {adherents.has(m.userId) && (
                        <span className="rounded-full bg-primary-dark px-2 py-0.5 text-[0.8rem] font-semibold text-white">Membre HCBE</span>
                      )}
                      {m.cvPublished && (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-[0.8rem] font-semibold text-ink">CV publié</span>
                      )}
                      {afro && (
                        <span className="rounded-full border border-primary bg-primary-faint px-2 py-0.5 text-[0.8rem] font-semibold text-primary-dark">Afrodescendant·e</span>
                      )}
                      {m._count.recommendations > 0 && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-[0.8rem] font-semibold text-white">{m._count.recommendations} recommandation{m._count.recommendations > 1 ? "s" : ""}</span>
                      )}
                    </div>
                    {m.publishedCount > 0 && (
                      <p className="mt-2 text-xs text-muted">
                        {m.publishedCount} contenu{m.publishedCount > 1 ? "s" : ""} publié{m.publishedCount > 1 ? "s" : ""}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            <Pagination page={page} total={total} perPage={PAGE} href={pageHref("/communaute/membres", { q, pays, secteur, lettre })} />
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6 text-center">
              <p className="font-display text-lg font-bold">Rejoindre la communauté</p>
              <p className="mt-1 text-sm text-ink-2">Inscrivez-vous et publiez directement vos articles, offres et événements.</p>
              <Link href="/inscription" className="mt-3 inline-block whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Je m&apos;inscris
              </Link>
            </div>
            <AlertsBox keywords={[]} />
            <AdSlot slot="SIDE" section="communaute" />
          </aside>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
