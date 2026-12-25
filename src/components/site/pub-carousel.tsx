/* eslint-disable @next/next/no-img-element -- visuels publicitaires externes, dimensions fixes */
"use client";

import { useEffect, useRef, useState } from "react";
import { clickHref } from "@/lib/pub-slots";
import { typo } from "@/lib/typo";

/* Carrousel publicitaire : toutes les campagnes de l'emplacement défilent
   (glissement horizontal, 6 s par vue, pause au survol, balayage tactile,
   fondu simple si l'utilisateur préfère moins d'animations). Chaque campagne
   montrée est signalée une fois au serveur pour le comptage. */

export type Slide = {
  id: string;
  kind: "IMAGE" | "CARD";
  advertiser: string;
  alt: string;
  image: string | null;
  imageMobile: string | null;
  photo: string | null;
  headline: string | null;
  tagline: string | null;
  cta: string | null;
  bg: string | null;
  fg: string | null;
};

const DUREE = 6000;

export function PubCarousel({ slides, tall, width, height }: { slides: Slide[]; tall: boolean; width: number; height: number }) {
  const [i, setI] = useState(0);
  const [pause, setPause] = useState(false);
  const vus = useRef(new Set<string>());
  const touch = useRef<number | null>(null);
  const n = slides.length;
  /* Un visuel fourni garde ses 200 px de haut sur téléphone ; des cartes seules ont la place de leur photo. */
  const bas = slides.some((s) => s.kind === "IMAGE");
  const cadre = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  /* Un affichage ne compte que si la publicité est vraiment à l'écran (au moins à moitié) :
     ni en bas d'une page jamais descendue, ni dans un emplacement masqué sur téléphone. */
  useEffect(() => {
    if (!cadre.current) return;
    const o = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.5 });
    o.observe(cadre.current);
    return () => o.disconnect();
  }, []);

  useEffect(() => {
    const s = slides[i];
    if (visible && s && !vus.current.has(s.id)) {
      vus.current.add(s.id);
      try {
        const ok = navigator.sendBeacon?.(`/api/pub/vue/${s.id}`);
        if (!ok) fetch(`/api/pub/vue/${s.id}`, { method: "POST", keepalive: true }).catch(() => {});
      } catch {}
    }
  }, [i, slides, visible]);

  useEffect(() => {
    if (n < 2 || pause || !visible) return;
    const t = setTimeout(() => setI((x) => (x + 1) % n), DUREE);
    return () => clearTimeout(t);
  }, [i, n, pause, visible]);

  if (n === 0) return null;

  return (
    <div
      ref={cadre}
      className={`pub-carousel @container group relative mx-auto w-full overflow-hidden border border-ink/15 bg-ink shadow-[0_14px_40px_-16px_rgba(0,0,0,.45)] ${tall ? "aspect-[300/600]" : `${bas ? "h-[200px]" : "h-[24rem]"} sm:h-auto sm:[aspect-ratio:var(--ar)]`}`}
      style={{ maxWidth: width, "--ar": `${width} / ${height}` } as React.CSSProperties}
      onMouseEnter={() => setPause(true)}
      onMouseLeave={() => setPause(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; setPause(true); }}
      onTouchEnd={(e) => {
        const dx = touch.current === null ? 0 : e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) setI((x) => (x + (dx < 0 ? 1 : n - 1)) % n);
        touch.current = null; setPause(false);
      }}
      aria-roledescription="carrousel"
      aria-label={`Publicités (${n})`}
    >
      <ul
        className="flex h-full transition-transform duration-700 ease-[cubic-bezier(.22,.61,.36,1)] motion-reduce:transition-none"
        style={{ transform: `translateX(-${i * 100}%)` }}
      >
        {slides.map((s, k) => (
          <li key={s.id} className="relative h-full w-full shrink-0" aria-hidden={k !== i} inert={k !== i}>
            <SlideView s={s} tall={tall} bas={bas} active={k === i} />
          </li>
        ))}
      </ul>

      {n > 1 && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-white/20">
            <div
              key={`${i}-${pause}-${visible}`}
              className="h-full bg-accent motion-reduce:animate-none"
              style={{ width: pause ? "100%" : undefined, animation: pause ? "none" : `pub-progress ${DUREE}ms linear forwards` }}
            />
          </div>
          <div className="absolute bottom-3 right-3 flex gap-1.5 rounded-full bg-ink/55 px-2.5 py-1.5" role="tablist">
            {slides.map((s, k) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={k === i}
                aria-label={`Voir ${s.advertiser}`}
                onClick={() => setI(k)}
                className={`relative h-1.5 transition-all before:absolute before:-inset-x-0.5 before:-inset-y-4 before:content-[''] ${k === i ? "w-7 bg-accent" : "w-2.5 bg-white/60 hover:bg-white"}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* Titre d'une carte : le mot entouré d'étoiles (« Cotonou vous *manque* ? ») passe en manuscrit, comme les titres du site. */
function Titre({ texte, clair }: { texte: string; clair: boolean }) {
  return typo(texte).split(/\*([^*]+)\*/).map((m, i) =>
    i % 2 ? <span key={i} className={`mr-[0.08em] font-script text-[1.28em] font-bold leading-[0.7] tracking-normal ${clair ? "text-primary-darker" : "text-accent"}`}>{m}</span> : m,
  );
}

/* Fond clair ? Le jaune ne s'y lirait pas. */
function estClair(hex: string) {
  const [r, v, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.299 + v * 0.587 + b * 0.114 > 150;
}

function SlideView({ s, tall, bas, active }: { s: Slide; tall: boolean; bas: boolean; active: boolean }) {
  const tint = s.bg ?? "#0b3d2e";
  const fg = s.fg ?? "#ffffff";
  const href = clickHref(s.id);
  const rel = "noopener nofollow sponsored";

  if (s.kind === "IMAGE" && s.image) {
    const mobile = s.imageMobile ?? s.image;
    return (
      <a href={href} target="_blank" rel={rel} aria-label={`${s.alt} (publicité, ${s.advertiser})`} className="block h-full w-full">
        <img src={s.image} alt={s.alt} className={`h-full w-full object-cover ${mobile !== s.image ? "hidden sm:block" : ""}`} />
        {mobile !== s.image && <img src={mobile} alt={s.alt} className="h-full w-full object-cover sm:hidden" />}
      </a>
    );
  }

  /* Carte : la photo entière, sans voile, tranchée en biais par l'aplat de la marque. Photo en haut dans
     la colonne et sur téléphone, à droite ailleurs. `bas` : bandeau bas de 200 px, sans photo sur téléphone. */
  const coupe = tall ? "pub-photo-haut" : bas ? "pub-photo-cote max-sm:hidden" : "pub-photo-cote max-sm:pub-photo-haut";
  return (
    <a href={href} target="_blank" rel={rel} aria-label={`${s.alt} (publicité, ${s.advertiser})`} className="relative block h-full w-full overflow-hidden" style={{ color: fg, background: tint }}>
      <div aria-hidden className="wax-bg-soft absolute inset-0" />
      <div aria-hidden className={`pub-photo pub-trait bg-accent ${coupe}`} />
      <div className={`pub-photo ${s.photo ? "" : "bg-white"} ${coupe}`}>
        {s.photo ? (
          <img src={s.photo} alt="" className={`h-full w-full object-cover transition-transform duration-[7000ms] ease-out motion-reduce:transition-none ${active ? "scale-[1.06]" : "scale-100"}`} />
        ) : s.image ? (
          <span className="flex h-full items-center justify-center p-[14%]"><img src={s.image} alt="" className="max-h-full max-w-full object-contain" /></span>
        ) : null}
      </div>
      {s.photo && s.image && (
        <span className={`absolute right-3 top-3 inline-flex h-12 items-center bg-white px-2.5 py-1.5 shadow-md ${bas ? "max-sm:hidden" : ""}`}>
          <img src={s.image} alt="" className="h-full w-auto max-w-32 object-contain" />
        </span>
      )}
      <div className={`absolute flex flex-col ${tall ? "inset-x-0 bottom-0 h-[52%] justify-start p-5 pt-6" : `inset-y-0 left-0 justify-center px-[3cqw] sm:w-[52%] ${bas ? "w-full max-sm:px-5" : "max-sm:inset-x-0 max-sm:top-auto max-sm:h-[56%] max-sm:justify-start max-sm:px-5 max-sm:pt-6"}`}`}>
        <p className={`text-balance font-display font-extrabold leading-[1.08] tracking-tight ${tall ? "text-[1.7rem]" : "text-[clamp(1.45rem,3.5cqw,2.15rem)]"}`}><Titre texte={s.headline ?? s.advertiser} clair={estClair(tint)} /></p>
        {s.tagline && <p className={`mt-2.5 text-pretty leading-snug opacity-95 ${tall ? "line-clamp-4 text-[0.95rem]" : "line-clamp-3 text-[clamp(0.9rem,1.6cqw,1rem)]"}`}>{typo(s.tagline)}</p>}
        <span className={`inline-flex w-fit items-center gap-2 bg-accent px-4 py-2.5 text-sm font-extrabold text-ink transition group-hover:bg-accent-dark ${tall ? "mt-4" : "mt-3.5"}`}>
          {s.cta ?? "Découvrir"} <span aria-hidden>→</span>
        </span>
      </div>
    </a>
  );
}
