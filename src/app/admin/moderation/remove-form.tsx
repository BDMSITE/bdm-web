"use client";

import { useActionState, useState } from "react";
import { removePublicationAction, type AdminActionState } from "@/lib/actions/admin";

/* Supprimer la publication d'un membre : le motif (facultatif) est envoyé à l'auteur. */

const BASE = "inline-flex min-h-11 items-center whitespace-nowrap rounded-xl px-5 text-[0.9375rem] font-bold transition-colors duration-150 disabled:opacity-60";

export function RemoveForm({ id, titre }: { id: string; titre: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<AdminActionState, FormData>(removePublicationAction, {});
  if (state.ok) return <span role="status" className="self-center text-sm font-semibold text-primary-dark">{state.message}</span>;
  if (!open) {
    return <button type="button" onClick={() => setOpen(true)} aria-label={`Supprimer « ${titre} »`} className={`${BASE} text-danger hover:bg-danger-light`}>Supprimer</button>;
  }
  return (
    <form action={action} className="basis-full rounded-xl bg-paper-2 p-4">
      <input type="hidden" name="id" value={id} />
      {state.error && <p role="alert" className="mb-2 text-sm font-semibold text-danger">{state.error}</p>}
      <label htmlFor={`motif-${id}`} className="block text-sm font-bold">Pourquoi la supprimer ? <span className="font-normal text-muted">(facultatif)</span></label>
      <p className="text-sm text-ink-2">L&apos;auteur est prévenu par e-mail et reçoit ce message.</p>
      <textarea id={`motif-${id}`} name="reason" autoFocus rows={3} maxLength={600} placeholder="Exemple : cette annonce contient un numéro de téléphone." className="mt-2 w-full max-w-prose rounded-xl border border-line bg-paper px-3 py-2 text-[0.9375rem] focus:border-primary focus:outline-none" />
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={`${BASE} bg-danger text-white hover:opacity-90`}>{pending ? "Suppression…" : "Supprimer du site"}</button>
        <button type="button" onClick={() => setOpen(false)} className={`${BASE} text-ink hover:bg-paper`}>Annuler</button>
      </div>
    </form>
  );
}
