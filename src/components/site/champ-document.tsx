"use client";

import { useId } from "react";
import { ChampFichier } from "@/components/site/champ-fichier";
import { DOCUMENT_MAX_MO, poids } from "@/lib/document-regles";

/* Document PDF joint, dans le back-office et l'espace membre (voir documentChoisi, lib/document.ts). */
export function ChampDocument({ actuel, titre = "", taille, invalide, inputClass }: { actuel?: string; titre?: string; taille?: number | null; invalide?: boolean; inputClass: string }) {
  const uid = useId();
  return (
    <div className="space-y-3">
      <div>
        <label htmlFor={uid} className="mb-1 block text-sm font-bold">Document PDF <span className="font-normal text-muted">(facultatif)</span></label>
        {actuel && (
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <a href={actuel} target="_blank" rel="noopener noreferrer" className="font-bold text-primary-dark underline underline-offset-4">Voir le document actuel{taille ? ` (${poids(taille)})` : ""}</a>
            <label className="flex min-h-10 items-center gap-2 text-ink-2">
              <input type="checkbox" name="documentRetirer" className="h-4 w-4 accent-primary" /> Retirer ce document
            </label>
          </div>
        )}
        <ChampFichier id={uid} name="document" accept="application/pdf,.pdf" maxMo={DOCUMENT_MAX_MO} formats="PDF" aria-invalid={invalide} />
        <p className="mt-1 text-xs text-muted">{actuel ? "Choisir un fichier remplace le document actuel. " : ""}PDF de {String(DOCUMENT_MAX_MO).replace(".", ",")} Mo au maximum. Les visiteurs le feuillettent sur la page et peuvent le télécharger.</p>
      </div>
      <div>
        <label htmlFor={`${uid}-t`} className="mb-1 block text-sm font-bold">Titre du document <span className="font-normal text-muted">(facultatif)</span></label>
        <input id={`${uid}-t`} name="documentTitle" maxLength={120} defaultValue={titre} placeholder="Ex. : Règlement de l'appel à projets" className={inputClass} />
        <p className="mt-1 text-xs text-muted">Sans titre, le nom du fichier est affiché.</p>
      </div>
    </div>
  );
}
