import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import { clickHref } from "@/lib/pub-slots";
import { typo } from "@/lib/typo";

/* Les partenaires de l'accueil, en damier de pagne : un carreau pour le logo, un carreau pour ce que le
   partenaire fait. Alimenté par les campagnes maison de la régie (un partenaire = un annonceur « maison »
   en diffusion), donc géré depuis /admin/regie. Mise en page dans globals.css (.damier). */

/** « Wanilo Studio, studio podcast à Cotonou » → « Studio podcast à Cotonou » (le nom est écrit à côté). */
function activite(alt: string, nom: string) {
  const t = alt.toLowerCase().startsWith(nom.toLowerCase()) ? alt.slice(nom.length).replace(/^[\s,:;–—-]+/, "") : alt;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

const TEINTES = ["bg-accent text-ink wax-bg-jaune", "bg-primary text-white wax-bg", "bg-primary-darker text-white wax-bg"];

export async function PartnersBand() {
  const now = new Date();
  const rows = await db.banner.findMany({
    where: { house: true, status: "PUBLISHED", startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
    /* La dernière ligne d'un annonceur l'emporte : une publicité ordinaire, pas son étape du voyage. */
    orderBy: [{ advertiser: "asc" }, { slot: "desc" }],
    select: { id: true, advertiser: true, image: true, alt: true },
  });
  const partners = [...new Map(rows.map((r) => [r.advertiser, r])).values()];
  if (partners.length === 0) return null;

  return (
    <section className="bg-paper-2 pt-14 lg:pt-20" aria-labelledby="partenaires-titre">
      <div className="mx-auto max-w-6xl px-4 pb-9">
        <h2 id="partenaires-titre" className="text-balance font-display text-3xl font-extrabold leading-tight sm:text-4xl">
          Avec eux, le pays est plus <span className="font-script text-[1.3em] font-bold leading-[0.8] text-primary">proche</span>
        </h2>
        <p className="mt-3 max-w-xl text-pretty leading-relaxed text-ink-2">Nos partenaires, et ce qu&apos;ils font pour vous.</p>
      </div>

      <ul className="damier" style={{ "--reste": 4 - (partners.length % 4), "--reste-2": 2 - (partners.length % 2) } as React.CSSProperties}>
        {partners.map((p, k) => (
          <li key={p.id}>
            <a href={clickHref(p.id)} target="_blank" rel="noopener sponsored" className="damier-paire group">
              <span className="damier-logo bg-white">
                {p.image ? (
                  <Image src={p.image} alt="" width={240} height={120} unoptimized />
                ) : (
                  <span className="text-center font-display text-xl font-extrabold leading-tight">{p.advertiser}</span>
                )}
              </span>
              <span className={`damier-texte ${TEINTES[k % 3]}`}>
                <span className="text-pretty font-display text-lg font-bold leading-snug">{typo(activite(p.alt, p.advertiser))}</span>
                <span className="mt-2 text-sm font-semibold decoration-2 underline-offset-4 group-hover:underline">
                  {p.advertiser}&nbsp;<ArrowUpRight aria-hidden className="inline h-4 w-4 align-[-0.15em] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </span>
              </span>
            </a>
          </li>
        ))}
        <li className="damier-vous">
          <Link href="/annonceurs" className="group flex h-full flex-col items-start justify-center gap-4 bg-primary-light p-6 text-primary-darker lg:p-8">
            <span className="text-balance font-display text-2xl font-extrabold leading-tight">
              Et si c&apos;était <span className="font-script text-[1.35em] font-bold leading-[0.8] text-primary">vous&nbsp;?</span>
            </span>
            <span className="inline-flex min-h-12 items-center gap-2 rounded bg-primary px-5 font-bold text-white group-hover:bg-primary-dark">
              Devenir partenaire <ArrowRight aria-hidden className="h-4 w-4" />
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
