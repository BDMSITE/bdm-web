"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

/* Affiche d'accueil (lib/affiche.ts) : s'ouvre une fois par visiteur, quand l'image est prête.
   <dialog> natif : touche Échap et focus gérés par le navigateur. Une nouvelle image s'ouvre
   de nouveau pour tout le monde. */

const VUE = "bdm-affiche-vue";

export function AfficheAccueil({ image, texte }: { image: string; texte: string }) {
  const [prete, setPrete] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const fermer = () => ref.current?.close();

  useEffect(() => {
    try { if (localStorage.getItem(VUE) === image) return; } catch { /* stockage refusé : l'affiche s'ouvre */ }
    const img = new window.Image();
    img.onload = () => setPrete(true);
    img.src = image;
    return () => { img.onload = null; };
  }, [image]);

  useEffect(() => {
    /* Le visiteur a déjà ouvert le menu : on ne passe pas par-dessus. */
    if (!prete || ref.current?.open || document.querySelector("dialog[open]")) return;
    ref.current?.showModal();
    try { localStorage.setItem(VUE, image); } catch { /* idem */ }
  }, [prete, image]);

  if (!prete) return null;
  return (
    <dialog
      ref={ref}
      aria-label="Message du HCBE"
      onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}
      className="affiche-accueil m-auto max-h-none max-w-none bg-transparent backdrop:bg-ink/75"
    >
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={texte} className="block h-auto max-h-[calc(100dvh-7rem)] w-auto max-w-[calc(100vw-2rem)] sm:max-w-[36rem]" />
        <button type="button" onClick={fermer} aria-label="Fermer l'affiche" className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full bg-ink/80 text-white hover:bg-ink">
          <X aria-hidden className="h-6 w-6" />
        </button>
      </div>
      <button type="button" onClick={fermer} className="flex min-h-12 w-full items-center justify-center bg-accent px-6 font-bold text-ink hover:bg-accent-dark">
        Entrer sur le site
      </button>
    </dialog>
  );
}
