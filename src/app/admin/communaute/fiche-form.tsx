"use client";

import { useActionState } from "react";
import type { AdminActionState } from "@/lib/actions/admin";
import { deleteUserAction, savePreparedAccountAction, sendPreparedLinkAction, setOfficialTitleAction } from "@/lib/actions/comptes";
import { ChampFichier } from "@/components/site/champ-fichier";
import { LieuFields } from "@/components/site/lieu-fields";

/* Formulaires d'un compte dans le back-office : fiche préparée, lien de validation, titre officiel, suppression. */

const INPUT = "w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none";
const LABEL = "mb-1 block text-sm font-bold";
const HINT = "mt-1 text-xs text-muted";
const PRINCIPAL = "min-h-11 rounded-xl bg-primary px-5 text-[0.9375rem] font-bold text-white hover:bg-primary-dark disabled:opacity-60";
const facultatif = <span className="font-normal text-muted">(facultatif)</span>;

function Retour({ state }: { state: AdminActionState }) {
  if (state.error) return <p role="alert" className="rounded-xl border border-danger bg-danger-light px-3 py-2 text-sm text-danger">{state.error}</p>;
  if (state.ok) return <p role="status" className="rounded-xl border border-primary bg-primary-faint px-3 py-2 text-sm text-primary-dark">{state.message}</p>;
  return null;
}

export type FicheValeurs = { id: string; nom: string; email: string; headline: string; officialTitle: string; country: string; city: string; bio: string; website: string; photo: string };

export function FicheForm({ v }: { v?: FicheValeurs }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(savePreparedAccountAction, {});
  return (
    <form action={action} className="space-y-4 px-5 pb-5">
      <Retour state={state} />
      {v && <input type="hidden" name="id" value={v.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="nom" className={LABEL}>Nom complet, tel qu&apos;il s&apos;affichera *</label>
          <input id="nom" name="nom" required minLength={2} maxLength={80} defaultValue={v?.nom} autoComplete="off" className={INPUT} />
        </div>
        <div>
          <label htmlFor="email" className={LABEL}>Son adresse e-mail *</label>
          <input id="email" name="email" type="email" required maxLength={200} defaultValue={v?.email} autoComplete="off" className={INPUT} />
          <p className={HINT}>Elle reçoit son lien à cette adresse, qui ne s&apos;affiche jamais sur le site.</p>
        </div>
        <div>
          <label htmlFor="headline" className={LABEL}>Fonction ou métier {facultatif}</label>
          <input id="headline" name="headline" maxLength={120} defaultValue={v?.headline} className={INPUT} />
        </div>
        <div>
          <label htmlFor="officialTitle" className={LABEL}>Titre officiel {facultatif}</label>
          <input id="officialTitle" name="officialTitle" maxLength={60} defaultValue={v?.officialTitle} placeholder="Président du HCBE" className={INPUT} />
          <p className={HINT}>Badge vérifié sur la fiche. Vous seul pouvez le donner : la personne ne peut pas le changer.</p>
        </div>
        <LieuFields country={v?.country} city={v?.city} inputClass={INPUT} labelClass={LABEL} />
        <div className="sm:col-span-2">
          <label htmlFor="website" className={LABEL}>Site web ou LinkedIn {facultatif}</label>
          <input id="website" name="website" type="url" maxLength={300} placeholder="https://" defaultValue={v?.website} className={INPUT} />
        </div>
      </div>
      <div>
        <label htmlFor="photo" className={LABEL}>Photo {facultatif}</label>
        {v?.photo && (
          <div className="mb-3 flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v.photo} alt="Photo actuelle" className="h-24 w-24 rounded-full border border-line object-cover" />
            <label className="flex min-h-10 items-center gap-2 text-sm text-ink-2"><input type="checkbox" name="removePhoto" className="h-4 w-4 accent-primary" /> Retirer cette photo</label>
          </div>
        )}
        <ChampFichier id="photo" name="photo" accept="image/jpeg,image/png,image/webp" maxMo={2} formats="JPG, PNG ou WebP" />
      </div>
      <div>
        <label htmlFor="bio" className={LABEL}>Présentation {facultatif}</label>
        <textarea id="bio" name="bio" rows={5} maxLength={1500} defaultValue={v?.bio} className={INPUT} />
      </div>
      <button type="submit" disabled={pending} className={PRINCIPAL}>{pending ? "Enregistrement…" : v ? "Enregistrer la fiche" : "Créer la fiche"}</button>
      {!v && <p className={HINT}>Aucun e-mail ne part maintenant : vous relisez la fiche, puis vous envoyez le lien.</p>}
    </form>
  );
}

export function LienForm({ id, email, dejaEnvoye }: { id: string; email: string; dejaEnvoye: boolean }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(sendPreparedLinkAction, {});
  return (
    <form action={action} className="space-y-3" onSubmit={(e) => { if (!window.confirm(`Envoyer le lien de validation à ${email} ?`)) e.preventDefault(); }}>
      <Retour state={state} />
      <input type="hidden" name="id" value={id} />
      <button type="submit" disabled={pending} className={PRINCIPAL}>{pending ? "Envoi…" : dejaEnvoye ? "Renvoyer le lien" : "Envoyer le lien de validation"}</button>
    </form>
  );
}

export function TitreForm({ id, titre }: { id: string; titre: string }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(setOfficialTitleAction, {});
  return (
    <form action={action} className="space-y-3 px-5 pb-5">
      <Retour state={state} />
      <input type="hidden" name="id" value={id} />
      <div>
        <label htmlFor="titre" className={LABEL}>Titre affiché en badge</label>
        <input id="titre" name="officialTitle" maxLength={60} defaultValue={titre} placeholder="Président du HCBE" className={`${INPUT} max-w-md`} />
        <p className={HINT}>La personne ne peut pas le changer elle-même. Videz le champ pour retirer le badge.</p>
      </div>
      <button type="submit" disabled={pending} className={PRINCIPAL}>{pending ? "Enregistrement…" : "Enregistrer le titre"}</button>
    </form>
  );
}

export function SupprimerForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(deleteUserAction, {});
  return (
    <form action={action} className="space-y-3">
      <Retour state={state} />
      <input type="hidden" name="id" value={id} />
      <div>
        <label htmlFor="confirm" className={LABEL}>Pour confirmer, tapez SUPPRIMER</label>
        <input id="confirm" name="confirm" required autoComplete="off" className={`${INPUT} max-w-xs`} />
      </div>
      <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-danger px-5 text-[0.9375rem] font-bold text-white hover:opacity-90 disabled:opacity-60">{pending ? "Suppression…" : "Supprimer définitivement"}</button>
    </form>
  );
}
