"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { Volet } from "@/lib/volets";

/* Haut de l'accueil : « Qu'est-ce qui vous manque du pays ? » et cinq photos qui répondent.
   Une seule est ouverte ; elles s'ouvrent l'une après l'autre, une seule fois, jusqu'au premier
   geste du visiteur. À la souris on ouvre en survolant ; au doigt, un premier appui ouvre, le
   second entre dans la rubrique. Mise en page dans globals.css (.volet). */

const PAUSE = 3800;

export function VoletsAccueil({ volets }: { volets: Volet[] }) {
  const [ouvert, setOuvert] = useState(0);
  const libre = useRef(true);
  const dejaOuvert = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    const t = setInterval(() => {
      if (!libre.current) return clearInterval(t);
      /* Onglet caché, menu ou affiche ouverts : le visiteur ne regarde pas les photos. */
      if (document.hidden || document.querySelector("dialog[open]")) return;
      i += 1;
      setOuvert(i % volets.length);
      if (i >= volets.length) clearInterval(t);
    }, PAUSE);
    return () => clearInterval(t);
  }, [volets.length]);

  const ouvrir = (i: number) => { libre.current = false; setOuvert(i); };

  return (
    <ul className="volets">
      {volets.map((v, i) => (
        <li key={v.cle} className="volet" data-ouvert={ouvert === i}>
          <Link
            href={v.href}
            onPointerEnter={(e) => { if (e.pointerType === "mouse") ouvrir(i); }}
            onPointerDown={() => { dejaOuvert.current = ouvert === i; }}
            onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) ouvrir(i); }}
            onClick={(e) => {
              /* detail = 0 : touche Entrée ou lecteur d'écran, on entre directement. */
              if (e.detail > 0 && !dejaOuvert.current && ouvert !== i) e.preventDefault();
              ouvrir(i);
            }}
          >
            <Image
              src={v.image}
              alt=""
              fill
              priority={i === 0}
              unoptimized={!v.image.startsWith("/images/")}
              sizes="(min-width: 1024px) 50vw, 100vw"
              style={v.cadrage ? { objectPosition: v.cadrage } : undefined}
            />
            <span className="volet-texte">
              <span className="volet-titre">{v.titre}</span>
              <span className="volet-suite">
                <span className="block text-pretty">{v.texte}</span>
                <span className="mt-1.5 block font-bold underline decoration-2 underline-offset-4">{v.action}</span>
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
