import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";
import { clickHref } from "@/lib/pub-slots";

/* « Nos partenaires » : bande pleine largeur sur l'accueil. Alimentée par les
   campagnes maison de la régie (un partenaire = un annonceur « maison » en
   diffusion), donc gérée depuis /admin/regie sans table supplémentaire. */

export async function PartnersBand() {
  const now = new Date();
  const rows = await db.banner.findMany({
    where: { house: true, status: "PUBLISHED", startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
    orderBy: [{ advertiser: "asc" }, { slot: "asc" }],
    select: { id: true, advertiser: true, image: true },
  });
  const partners = [...new Map(rows.map((r) => [r.advertiser, r])).values()];
  if (partners.length === 0) return null;

  return (
    <section className="bg-paper-2" aria-labelledby="partenaires-titre">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h2 id="partenaires-titre" className="font-display text-xl font-extrabold">Nos partenaires</h2>

        <ul className="mt-5 grid grid-cols-2 items-center gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {partners.map((p) => (
            <li key={p.id}>
              <a href={clickHref(p.id)} target="_blank" rel="noopener sponsored" title={p.advertiser} className="flex h-24 items-center justify-center rounded bg-paper p-4 transition-shadow hover:shadow-[0_10px_24px_-14px_rgba(0,0,0,.45)]">
                {p.image ? (
                  <Image src={p.image} alt={p.advertiser} width={200} height={96} unoptimized className="max-h-16 w-auto max-w-full object-contain" />
                ) : (
                  <span className="text-center font-display text-lg font-extrabold leading-tight">{p.advertiser}</span>
                )}
              </a>
            </li>
          ))}
          <li>
            <Link href="/annonceurs" className="flex h-24 flex-col items-center justify-center rounded border-2 border-dashed border-primary/50 p-3 text-center font-bold leading-tight text-primary transition-colors hover:border-primary hover:bg-primary hover:text-white">
              Il manque votre logo ?
              <span className="mt-1 text-sm font-semibold underline underline-offset-4">Devenir partenaire</span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
