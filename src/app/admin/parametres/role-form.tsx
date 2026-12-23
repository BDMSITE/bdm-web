"use client";

import { Liste } from "@/components/site/liste";
import { useActionState } from "react";
import { setUserRoleAction, addTeamMemberAction, type AdminActionState } from "@/lib/actions/admin";

/* Paramètres : attribution des rôles (administrateur uniquement).
   RoleSelect = select + Appliquer sur une ligne de l'équipe ;
   AddTeamMemberForm = nommer administrateur un compte ACTIVE existant, par e-mail.
   Deux rôles visibles : Membre et Administrateur (décision Josué 30/10). */

export const ROLE_OPTIONS = [
  { value: "USER", label: "Membre" },
  { value: "ADMIN", label: "Administrateur" },
] as const;

/* Rôles hérités : proposés seulement à la personne qui en a déjà un, pour ne pas la rétrograder par erreur. */
const AUTRES: Record<string, string> = { EDITOR: "Rédaction", MODERATOR: "Modération", REGIE: "Régie publicitaire" };

const SELECT = "rounded-xl border border-line bg-paper px-2 py-1 text-xs font-semibold focus:border-primary focus:outline-none";
const BTN = "inline-flex min-h-9 items-center whitespace-nowrap rounded-lg border border-line bg-paper px-3 text-[0.8125rem] font-bold text-ink hover:border-primary hover:text-primary-dark disabled:opacity-50";

function Retour({ state }: { state: AdminActionState }) {
  if (state.error) return <span role="alert" className="text-xs text-danger">{state.error}</span>;
  if (state.ok) return <span role="status" className="text-xs text-primary-dark">{state.message}</span>;
  return null;
}

export function RoleSelect({ id, role, self }: { id: string; role: string; self: boolean }) {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(setUserRoleAction, {});
  return (
    <form
      action={action}
      className="flex flex-col items-start gap-1"
      onSubmit={(e) => {
        const choix = new FormData(e.currentTarget).get("role");
        if (choix === "USER" && !window.confirm("Retirer cette personne de l'équipe ? Elle n'aura plus accès à l'administration.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-nowrap items-center gap-2">
        <Liste name="role" defaultValue={role} aria-label="Rôle" className={SELECT}>
          {AUTRES[role] && <option value={role}>{AUTRES[role]}</option>}
          {ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value} disabled={self && o.value !== "ADMIN"}>{o.label}</option>
          ))}
        </Liste>
        <button type="submit" disabled={pending} className={BTN}>{pending ? "…" : "Appliquer"}</button>
      </div>
      <Retour state={state} />
    </form>
  );
}

export function AddTeamMemberForm() {
  const [state, action, pending] = useActionState<AdminActionState, FormData>(addTeamMemberAction, {});
  return (
    <form action={action} noValidate className="mt-4 flex flex-wrap items-end gap-3">
      <div className="min-w-[240px] flex-1">
        <label htmlFor="team-email" className="mb-1 block text-sm font-bold">E-mail d&apos;un compte existant</label>
        <input
          id="team-email"
          name="email"
          type="email"
          required
          maxLength={200}
          placeholder="prenom.nom@exemple.org"
          className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none"
        />
      </div>
      <div>
        <label htmlFor="team-role" className="mb-1 block text-sm font-bold">Rôle</label>
        <Liste id="team-role" name="role" defaultValue="ADMIN" className="rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none">
          {ROLE_OPTIONS.filter((o) => o.value !== "USER").map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Liste>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 whitespace-nowrap rounded-xl bg-primary px-5 py-2 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-50"
      >
        {pending ? "…" : "Nommer administrateur"}
      </button>
      <div className="basis-full"><Retour state={state} /></div>
    </form>
  );
}
