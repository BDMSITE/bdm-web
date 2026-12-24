"use client";

import { useId, useState } from "react";
import { ChampFichier } from "@/components/site/champ-fichier";

/* Image d'un contenu ou d'un portrait dans le back-office : on choisit un fichier sur
   l'ordinateur ou le téléphone ; coller une adresse web reste possible en second choix.
   Champs envoyés : `<name>Fichier`, `<name>` (adresse) et `<name>Retirer`. Sans rien
   choisir, l'image actuelle est gardée (voir imageAdmin dans lib/photo.ts). */

const INPUT = "w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none aria-[invalid=true]:border-danger";

export function ChampImage({ name, label, actuelle, invalide, aide, obligatoire }: { name: string; label: string; actuelle?: string; invalide?: boolean; aide?: string; /** Pas de « facultatif » ni de case « Retirer ». */ obligatoire?: boolean }) {
  const uid = useId();
  const [adresse, setAdresse] = useState(false);
  return (
    <div>
      <label htmlFor={uid} className="mb-1 block text-sm font-bold">{label} {obligatoire ? "*" : <span className="font-normal text-muted">(facultatif)</span>}</label>
      {actuelle && (
        <div className="mb-3 flex flex-wrap items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={actuelle} alt="Image actuelle" className="h-24 w-auto max-w-full rounded-lg border border-line object-cover" />
          {!obligatoire && (
            <label className="flex min-h-10 items-center gap-2 text-sm text-ink-2">
              <input type="checkbox" name={`${name}Retirer`} className="h-4 w-4 accent-primary" /> Retirer cette image
            </label>
          )}
        </div>
      )}
      <ChampFichier id={uid} name={`${name}Fichier`} accept="image/jpeg,image/png,image/webp" maxMo={3} formats="JPG, PNG ou WebP" aria-invalid={invalide} />
      <p className="mt-1 text-xs text-muted">{actuelle ? "Choisir un fichier remplace l'image actuelle. " : ""}JPG, PNG ou WebP. Une photo trop lourde est réduite automatiquement.{aide ? ` ${aide}` : ""}</p>
      {adresse ? (
        <input name={name} type="url" maxLength={500} placeholder="https://…" aria-label={`${label} : adresse web`} aria-invalid={invalide} className={`${INPUT} mt-2`} />
      ) : (
        <button type="button" onClick={() => setAdresse(true)} className="inline-flex min-h-10 items-center text-sm font-bold text-primary-dark hover:underline">Coller plutôt une adresse web</button>
      )}
    </div>
  );
}
