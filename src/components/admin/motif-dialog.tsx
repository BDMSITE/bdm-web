"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import type { AdminActionState } from "@/lib/actions/admin";

/* Bouton de ligne qui ouvre une petite fenêtre : confirmer, et écrire (si on veut) le motif
   envoyé par e-mail au membre concerné. */

type Action = (prev: AdminActionState, formData: FormData) => Promise<AdminActionState>;

export function MotifDialog({ action, fields, label, titre, aide, bouton, placeholder }: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  titre: string;
  aide: string;
  bouton: string;
  placeholder?: string;
}) {
  const [state, formAction, pending] = useActionState<AdminActionState, FormData>(action, {});
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    if (state.ok) ref.current?.close();
  }, [state]);

  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-lg px-3 text-[0.8125rem] font-bold text-danger hover:bg-danger-light">
        {label}
      </button>
      <dialog ref={ref} aria-labelledby={`${id}-t`} className="m-auto w-[min(32rem,calc(100vw-2rem))] whitespace-normal rounded-2xl bg-paper p-6 text-left text-ink backdrop:bg-ink/50">
        <form action={formAction}>
          {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <h2 id={`${id}-t`} className="text-balance font-display text-xl font-bold">{titre}</h2>
          <p className="mt-2 text-[0.9375rem] text-ink-2">{aide}</p>
          {state.error && <p role="alert" className="mt-3 text-sm font-semibold text-danger">{state.error}</p>}
          <label htmlFor={`${id}-m`} className="mt-4 block text-sm font-bold">Votre message <span className="font-normal text-muted">(facultatif)</span></label>
          <textarea id={`${id}-m`} name="reason" rows={3} maxLength={600} placeholder={placeholder} className="mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-[0.9375rem] focus:border-primary focus:outline-none" />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className="min-h-11 rounded-xl bg-danger px-5 text-[0.9375rem] font-bold text-white hover:opacity-90 disabled:opacity-60">{pending ? "Un instant…" : bouton}</button>
            <button type="button" onClick={() => ref.current?.close()} className="min-h-11 rounded-xl px-5 text-[0.9375rem] font-bold text-ink hover:bg-paper-2">Annuler</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
