"use client";

import { useEffect } from "react";

/* React vide les formulaires après chaque envoi, même quand le serveur répond par une
   erreur : la personne devrait tout retaper. On annule cette remise à zéro tant que le
   formulaire affiche une erreur. En cas de succès, rien ne change.
   Dans les deux cas, la réponse est amenée à l'écran : sur un long formulaire, elle
   s'affiche tout en haut alors que le bouton est tout en bas. */
export function GardeSaisie() {
  useEffect(() => {
    const garder = (e: Event) => {
      const f = e.target;
      if (!(f instanceof HTMLFormElement)) return;
      if (f.querySelector('[role="alert"]')) e.preventDefault();
      requestAnimationFrame(() => {
        const m = f.querySelector('[role="alert"], [role="status"]');
        if (!m) return;
        const { top, bottom } = m.getBoundingClientRect();
        if (top < 90 || bottom > window.innerHeight) m.scrollIntoView({ block: "center" });
      });
    };
    document.addEventListener("reset", garder, true);
    return () => document.removeEventListener("reset", garder, true);
  }, []);
  return null;
}
