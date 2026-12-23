"use client";

import { useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createArticleAction, type AdminActionState } from "@/lib/actions/admin";
import { ChampImage } from "@/components/admin/champ-image";
import { ChampDocument } from "@/components/site/champ-document";
import { ChampCredit } from "@/components/site/champ-credit";

/* Formulaire « Nouvel article » de la rédaction (repliable). */

const INPUT = "w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none";

export function ArticleForm() {
  const demande = useSearchParams().get("nouveau") === "ARTICLE";
  const [choix, setOpen] = useState<boolean | null>(null);
  const open = choix ?? demande;
  const [state, action, pending] = useActionState<AdminActionState, FormData>(createArticleAction, {});

  if (!open) {
    return (
      <>
        {state.ok && (
          <p role="status" className="rounded-xl border border-primary bg-primary-faint px-3 py-2 text-sm text-primary-dark">{state.message}</p>
        )}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dark"
        >
          Écrire un article
        </button>
      </>
    );
  }

  return (
    <form action={action} data-panneau className="w-full space-y-5 rounded-2xl bg-paper p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Nouvel article</h2>
        <button type="button" onClick={() => setOpen(false)} className="min-h-10 rounded-xl px-3 text-sm font-bold text-ink-2 hover:bg-paper-2 hover:text-ink">
          Fermer
        </button>
      </div>

      {state.error && (
        <p role="alert" className="rounded-xl border border-danger bg-danger-light px-3 py-2.5 text-sm text-danger">{state.error}</p>
      )}
      {state.ok && (
        <p role="status" className="rounded-xl border border-primary bg-primary-faint px-3 py-2.5 text-sm text-primary-dark">{state.message}</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="title" className="mb-1 block text-sm font-bold">Titre *</label>
          <input id="title" name="title" required minLength={5} maxLength={160} className={INPUT} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="excerpt" className="mb-1 block text-sm font-bold">Résumé <span className="font-normal text-muted">(une ou deux phrases, visibles dans les listes)</span></label>
          <textarea id="excerpt" name="excerpt" rows={2} maxLength={400} className={INPUT} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="body" className="mb-1 block text-sm font-bold">Texte *</label>
          <textarea id="body" name="body" rows={12} required minLength={30} className={`${INPUT} leading-relaxed`} />
          <p className="mt-1 text-xs text-muted">Laissez une ligne vide entre deux paragraphes. Pour du gras : **mot**. Pour une liste : un tiret en début de ligne.</p>
        </div>
        <div className="sm:col-span-2">
          <ChampImage name="cover" label="Image de couverture" aide="Vérifiez que vous avez le droit de l'utiliser." />
        </div>
        <div className="sm:col-span-2">
          <ChampCredit inputClass={INPUT} />
        </div>
        <div className="sm:col-span-2">
          <ChampDocument inputClass={INPUT} />
        </div>
        <div>
          <label htmlFor="country" className="mb-1 block text-sm font-bold">Pays</label>
          <input id="country" name="country" maxLength={80} className={INPUT} />
        </div>
        <div>
          <label htmlFor="city" className="mb-1 block text-sm font-bold">Ville</label>
          <input id="city" name="city" maxLength={80} className={INPUT} />
        </div>
        <div>
          <label htmlFor="keywords" className="mb-1 block text-sm font-bold">Mots-clés</label>
          <input id="keywords" name="keywords" maxLength={500} placeholder="Portrait, Retour au pays, Cotonou" className={INPUT} />
          <p className="mt-1 text-xs text-muted">Séparés par des virgules, 15 au plus.</p>
        </div>
        <div>
          <label htmlFor="status" className="mb-1 block text-sm font-bold">Que faire maintenant ?</label>
          <select id="status" name="status" defaultValue="DRAFT" className={INPUT}>
            <option value="DRAFT">Garder en brouillon (invisible)</option>
            <option value="PUBLISHED">Publier tout de suite</option>
          </select>
        </div>
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="asAuthor" defaultChecked className="h-4 w-4 accent-primary" />
          Signer avec mon profil
        </label>
        <label className="flex items-center gap-2.5 text-sm">
          <input type="checkbox" name="featured" className="h-4 w-4 accent-primary" />
          Épingler dans le bandeau « En direct »
        </label>
      </div>

      <div className="flex justify-end gap-2">
        <button
          type="submit"
          disabled={pending}
          className="whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-50"
        >
          {pending ? "Enregistrement…" : "Enregistrer l'article"}
        </button>
      </div>
    </form>
  );
}
