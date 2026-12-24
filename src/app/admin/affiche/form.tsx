"use client";

import { useActionState } from "react";
import { saveAfficheAction, type AdminActionState } from "@/lib/actions/admin";
import { ChampImage } from "@/components/admin/champ-image";

const INPUT = "w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none";
const LABEL = "mb-1 block text-sm font-bold";

export function AfficheForm({ image, texte, debut, fin }: { image?: string; texte: string; debut: string; fin: string }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(saveAfficheAction, {});
  return (
    <form action={action} className="space-y-4 px-5 pb-5">
      {state.error && <p role="alert" className="rounded-xl border border-danger bg-danger-light px-3 py-2 text-sm text-danger">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-xl border border-primary bg-primary-faint px-3 py-2 text-sm text-primary-dark">{state.message}</p>}
      <ChampImage name="image" label="Image de l'affiche" actuelle={image} obligatoire aide="Une affiche en hauteur se lit mieux sur téléphone." />
      <div>
        <label htmlFor="affiche-texte" className={LABEL}>Texte écrit sur l&apos;affiche *</label>
        <textarea id="affiche-texte" name="texte" rows={3} required minLength={5} maxLength={600} defaultValue={texte} className={INPUT} />
        <p className="mt-1 text-xs text-muted">Recopiez ce qui est écrit : il est lu à voix haute aux personnes qui ne voient pas l&apos;image.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="affiche-debut" className={LABEL}>Premier jour *</label>
          <input id="affiche-debut" name="debut" type="date" required defaultValue={debut} className={INPUT} />
        </div>
        <div>
          <label htmlFor="affiche-fin" className={LABEL}>Dernier jour *</label>
          <input id="affiche-fin" name="fin" type="date" required defaultValue={fin} className={INPUT} />
          <p className="mt-1 text-xs text-muted">Le lendemain, l&apos;affiche disparaît toute seule.</p>
        </div>
      </div>
      <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-primary px-5 text-[0.9375rem] font-bold text-white hover:bg-primary-dark disabled:opacity-60">
        {pending ? "Enregistrement…" : "Enregistrer l'affiche"}
      </button>
    </form>
  );
}
