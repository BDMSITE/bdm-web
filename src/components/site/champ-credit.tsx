/* Crédit de la photo, commun au back-office et à l'espace membre (lib/credit-photo.ts). */
export function ChampCredit({ credit, source, champ, inputClass }: { credit?: string; source?: string; champ?: string; inputClass: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="coverCredit" className="mb-1 block text-sm font-bold">Crédit de la photo <span className="font-normal text-muted">(facultatif)</span></label>
        <input id="coverCredit" name="coverCredit" maxLength={200} defaultValue={credit} placeholder="Ex. : Awa Dossou, CC BY-SA 4.0" aria-invalid={champ === "coverCredit" || undefined} className={inputClass} />
        <p className="mt-1 text-xs text-muted">Nom du photographe, affiché sous la photo. Obligatoire pour une photo trouvée sur Internet.</p>
      </div>
      <div>
        <label htmlFor="coverSource" className="mb-1 block text-sm font-bold">Page d&apos;origine de la photo <span className="font-normal text-muted">(facultatif)</span></label>
        <input id="coverSource" name="coverSource" type="url" maxLength={500} defaultValue={source} placeholder="https://…" aria-invalid={champ === "coverSource" || undefined} className={inputClass} />
      </div>
    </div>
  );
}
