"use client";

import { useActionState } from "react";
import type { AdminActionState } from "@/lib/actions/admin";

/* Bouton d'action du back-office : un mini-formulaire qui appelle une action
   serveur avec des champs cachés (id, décision…) et affiche le retour. */

type Action = (prev: AdminActionState, formData: FormData) => Promise<AdminActionState>;

const TONES = {
  primary: "bg-primary text-white hover:bg-primary-dark",
  neutral: "border border-line bg-paper text-ink hover:border-primary hover:text-primary-dark",
  danger: "text-danger hover:bg-danger-light",
} as const;

export function ActionButton({
  action,
  fields,
  label,
  tone = "neutral",
  confirm,
  grand = false,
}: {
  action: Action;
  fields: Record<string, string>;
  label: string;
  tone?: keyof typeof TONES;
  confirm?: string;
  /** Taille confortable (fiches à valider) ; sinon taille de ligne de tableau. */
  grand?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AdminActionState, FormData>(action, {});
  return (
    <form
      action={formAction}
      className={`inline-flex flex-col gap-1 ${grand ? "items-start" : "items-end"}`}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button
        type="submit"
        disabled={pending}
        className={`inline-flex items-center whitespace-nowrap font-bold transition-colors duration-150 disabled:opacity-50 ${grand ? "min-h-11 rounded-xl px-5 text-[0.9375rem]" : "min-h-9 rounded-lg px-3 text-[0.8125rem]"} ${TONES[tone]}`}
      >
        {pending ? "Un instant…" : label}
      </button>
      {state.error && (
        <span role="alert" className="max-w-[220px] text-sm font-semibold text-danger">{state.error}</span>
      )}
    </form>
  );
}
