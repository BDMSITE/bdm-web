"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ArrowRight, Motorbike, Pause, Play } from "lucide-react";
import { clickHref } from "@/lib/pub-slots";
import { typo } from "@/lib/typo";
import type { EtapeVoyage } from "@/lib/pub";

/* « Préparez votre voyage au pays » : un zémidjan roule d'étape en étape, et la photo change quand il arrive.
   Chaque étape est une campagne de la régie (emplacement VOYAGE), comptée comme les autres publicités.
   Le voyage avance seul quand la section est à l'écran ; il s'arrête sur le bouton pause, quand on lit
   une étape à la souris ou au clavier, et ne démarre pas si l'on préfère moins d'animations.
   Mise en page et mouvements dans globals.css (.voyage). */

export function VoyageAccueil({ etapes }: { etapes: EtapeVoyage[] }) {
  const n = etapes.length;
  /* `tour` relance l'animation de la route, même quand on choisit l'étape déjà affichée. */
  const [{ i, avant, tour }, setRoute] = useState({ i: 0, avant: -1, tour: 0 });
  const [arret, setArret] = useState(false);
  const [lecture, setLecture] = useState(false);
  const [visible, setVisible] = useState(false);
  const [cache, setCache] = useState(false);
  const [vise, setVise] = useState(-1);
  const cadre = useRef<HTMLElement | null>(null);
  const vus = useRef(new Set<string>());
  const doigt = useRef<{ x: number; y: number } | null>(null);

  const aller = (k: number) => setRoute((r) => ({ i: (k + n) % n, avant: r.i === (k + n) % n ? r.avant : r.i, tour: r.tour + 1 }));

  useEffect(() => {
    if (!cadre.current) return;
    const o = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.4 });
    o.observe(cadre.current);
    const onglet = () => setCache(document.hidden);
    document.addEventListener("visibilitychange", onglet);
    return () => { o.disconnect(); document.removeEventListener("visibilitychange", onglet); };
  }, []);

  /* Un affichage compte une fois par page, quand l'étape est vraiment à l'écran. */
  useEffect(() => {
    const id = etapes[i]?.id;
    if (!visible || cache || !id || vus.current.has(id)) return;
    vus.current.add(id);
    try {
      if (!navigator.sendBeacon?.(`/api/pub/vue/${id}`)) fetch(`/api/pub/vue/${id}`, { method: "POST", keepalive: true }).catch(() => {});
    } catch {}
  }, [i, etapes, visible, cache]);

  if (n < 2) return null;
  const roule = visible && !cache && !arret && !lecture;

  return (
    <section
      ref={cadre}
      className="voyage bg-primary-darker text-white"
      data-roule={roule}
      aria-labelledby="t-voyage"
      style={{ "--n": n } as React.CSSProperties}
      onTouchStart={(e) => { doigt.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
      onTouchEnd={(e) => {
        const d = doigt.current;
        doigt.current = null;
        if (!d) return;
        const dx = e.changedTouches[0].clientX - d.x;
        if (Math.abs(dx) > 45 && Math.abs(dx) > 1.5 * Math.abs(e.changedTouches[0].clientY - d.y)) aller(i + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="voyage-photos">
        <div aria-hidden className="voyage-trait bg-accent" />
        <div className="voyage-cadre">
          {etapes.map((e, k) => {
            const etat = k === i ? "ici" : k === avant ? "avant" : "loin";
            /* La suivante et celle que l'on vise sont chargées d'avance ; les autres attendent leur tour. */
            const utile = etat !== "loin" || k === (i + 1) % n || k === vise;
            return (
              <div key={e.id} className="voyage-photo" data-etat={etat}>
                {!utile ? null : e.photo ? (
                  <Image src={e.photo} alt="" fill unoptimized={!e.photo.startsWith("/pub/")} sizes="(min-width: 1024px) 64vw, 100vw" />
                ) : e.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- logo d'annonceur, dimensions libres
                  <span className="flex h-full items-center justify-center bg-white p-[16%]"><img src={e.image} alt="" className="max-h-full max-w-full object-contain" /></span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="voyage-texte"
        onPointerEnter={(e) => { if (e.pointerType === "mouse") setLecture(true); }}
        onPointerLeave={() => setLecture(false)}
        onFocus={(e) => { if (e.target.matches(":focus-visible")) setLecture(true); }}
        onBlur={() => setLecture(false)}
      >
        <h2 id="t-voyage" className="text-balance font-display text-3xl font-extrabold leading-tight sm:text-4xl">
          Préparez votre voyage au <span className="font-script text-[1.3em] font-bold leading-[0.8] text-accent">pays</span>
        </h2>
        <p className="mt-3 text-pretty leading-relaxed text-white/90">{n} étapes, et un partenaire pour vous aider à chacune.</p>
        <div className="voyage-etapes">
          {etapes.map((e, k) => (
            <div key={e.id} className="voyage-etape" data-ici={k === i} inert={k !== i} aria-hidden={k !== i}>
              <p className="font-bold text-accent">Étape {k + 1} sur {n}</p>
              <h3 className="voyage-lieu font-display font-extrabold"><span>{typo(e.place ?? "")}</span></h3>
              <p className="mt-3 text-pretty text-lg font-bold leading-snug">{typo((e.headline ?? e.advertiser).replaceAll("*", ""))}</p>
              {e.tagline && <p className="mt-1.5 max-w-[44ch] text-pretty leading-relaxed text-white/90">{typo(e.tagline)}</p>}
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
                <a href={clickHref(e.id)} target="_blank" rel="noopener nofollow sponsored" aria-label={`${e.cta ?? "Découvrir"} : ${e.advertiser} (publicité, nouvel onglet)`} className="inline-flex min-h-12 items-center gap-2 rounded bg-accent px-6 font-bold text-ink hover:bg-accent-dark">
                  {e.cta ?? "Découvrir"} <ArrowRight aria-hidden className="h-4 w-4" />
                </a>
                <span className="flex items-center gap-3 text-sm font-semibold">
                  avec{" "}
                  {e.image && e.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- logo d'annonceur, dimensions libres
                    <span className="inline-flex h-12 items-center bg-white px-2.5 py-1.5"><img src={e.image} alt={e.advertiser} className="h-full w-auto max-w-32 object-contain" /></span>
                  ) : e.advertiser}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="voyage-route">
        <ol>
          {etapes.map((e, k) => (
            <li key={e.id} data-etat={k < i ? "passee" : k === i ? "ici" : "loin"}>
              <span aria-hidden className="voyage-ligne"><span key={k === i ? tour : "fixe"} /></span>
              {k === i && (
                <span key={`moto-${tour}`} aria-hidden className="voyage-moto" onAnimationEnd={(ev) => { if (ev.target === ev.currentTarget) aller(i + 1); }}>
                  <span><Motorbike className="h-5 w-5" /></span>
                </span>
              )}
              <button type="button" onPointerEnter={() => setVise(k)} onFocus={() => setVise(k)} onClick={() => aller(k)} aria-current={k === i ? "step" : undefined} aria-label={`Étape ${k + 1} sur ${n} : ${e.place}`}>
                <span aria-hidden className="voyage-numero">{k + 1}</span>
                <span className="max-lg:hidden">{e.place}</span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="voyage-pause" onClick={() => setArret((a) => !a)} aria-label={arret ? "Reprendre le voyage" : "Mettre le voyage en pause"}>
          {arret ? <Play aria-hidden className="h-5 w-5" /> : <Pause aria-hidden className="h-5 w-5" />}
        </button>
      </div>
    </section>
  );
}
