"use client";

import { useEffect } from "react";
import Link from "next/link";

/* Écran affiché quand une page ou un envoi échoue de façon imprévue. */

export default function Erreur({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-start px-4 py-16 lg:py-24">
      <h1 className="text-balance font-display text-3xl font-extrabold sm:text-4xl">Un problème est survenu</h1>
      <p className="mt-4 text-lg text-ink-2">
        La page n&apos;a pas pu s&apos;afficher ou votre envoi n&apos;est pas passé. Vérifiez votre connexion, puis réessayez. Si vous envoyiez un fichier, choisissez-en un plus léger.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className="rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Réessayer</button>
        <Link href="/" className="rounded border-2 border-primary px-5 py-2.5 text-[0.95rem] font-bold text-primary hover:bg-primary hover:text-white">Retour à l&apos;accueil</Link>
      </div>
    </main>
  );
}
