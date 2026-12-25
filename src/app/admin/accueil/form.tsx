"use client";

import { useActionState } from "react";
import { saveVoletAction, type AdminActionState } from "@/lib/actions/admin";
import { ChampFichier } from "@/components/site/champ-fichier";

const INPUT = "w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none";
const LABEL = "mb-1 block text-sm font-bold";
const facultatif = <span className="font-normal text-muted">(facultatif)</span>;

export function VoletForm({ cle, titre, image, changee, credit, source }: { cle: string; titre: string; image: string; changee: boolean; credit: string; source: string }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(saveVoletAction, {});
  return (
    <form action={action} className="space-y-4 px-5 pb-5">
      {state.error && <p role="alert" className="rounded-xl border border-danger bg-danger-light px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-xl border border-primary bg-primary-faint px-3 py-2 text-sm text-primary-dark">{state.message}</p>}
      <input type="hidden" name="cle" value={cle} />
      <div className="flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={`Photo actuelle : ${titre}`} className="h-32 w-auto max-w-full rounded-lg border border-line object-cover" />
        {changee && <label className="flex min-h-10 items-center gap-2 text-sm text-ink-2"><input type="checkbox" name="imageRetirer" className="h-4 w-4 accent-primary" /> Remettre la photo d&apos;origine</label>}
      </div>
      <div>
        <label htmlFor={`photo-${cle}`} className={LABEL}>Nouvelle photo</label>
        <ChampFichier id={`photo-${cle}`} name="imageFichier" accept="image/jpeg,image/png,image/webp" maxMo={3} formats="JPG, PNG ou WebP" />
        <p className="mt-1 text-xs text-muted">Une grande photo nette, avec le sujet au milieu et sans texte dessus : elle est recadrée en hauteur sur ordinateur, en largeur sur téléphone.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`credit-${cle}`} className={LABEL}>Crédit de la photo {facultatif}</label>
          <input id={`credit-${cle}`} name="coverCredit" maxLength={200} defaultValue={credit} placeholder="Ex. : Awa Dossou, CC BY-SA 4.0" className={INPUT} />
          <p className="mt-1 text-xs text-muted">Nom du photographe, affiché dans les mentions légales. Obligatoire pour une photo trouvée sur Internet.</p>
        </div>
        <div>
          <label htmlFor={`source-${cle}`} className={LABEL}>Page d&apos;origine de la photo {facultatif}</label>
          <input id={`source-${cle}`} name="coverSource" type="url" maxLength={500} defaultValue={source} placeholder="https://…" className={INPUT} />
        </div>
      </div>
      <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-primary px-5 text-[0.9375rem] font-bold text-white hover:bg-primary-dark disabled:opacity-60">
        {pending ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
