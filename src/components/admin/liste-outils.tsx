import Link from "next/link";
import type { ContentStatus, ContentType } from "@prisma/client";
import { contentHref } from "@/lib/routes";
import { nbPages, PAR_PAGE } from "@/lib/admin-liste";
import { removePublicationAction, setContentStatusAction } from "@/lib/actions/admin";
import { ActionButton } from "./action-button";
import { MotifDialog } from "./motif-dialog";
import { BTN_LIGNE, CONTENT_STATUS_LABEL, EditLink, fmtNumber } from "./ui";

/* Outils communs aux listes de contenus : recherche, pages et boutons de ligne. */

const INPUT = "min-h-10 rounded-xl border border-line bg-paper px-3 text-sm focus:border-primary focus:outline-none";
const ETATS = ["PUBLISHED", "DRAFT", "IN_MODERATION", "ARCHIVED", "REJECTED"] as const;

function adresse(base: string, params: Record<string, string | undefined>) {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) u.set(k, v);
  const s = u.toString();
  return s ? `${base}?${s}` : base;
}

export function RechercheListe({ base, q, etat, fixes = {}, placeholder = "Titre, ville, mot-clé…" }: { base: string; q: string; etat?: string; fixes?: Record<string, string>; placeholder?: string }) {
  return (
    <form action={base} className="mb-4 flex flex-wrap items-center gap-2">
      {Object.entries(fixes).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input type="search" name="q" defaultValue={q} maxLength={80} aria-label="Rechercher" placeholder={placeholder} className={`${INPUT} w-full sm:w-72`} />
      <select name="etat" defaultValue={etat ?? ""} aria-label="État" className={INPUT}>
        <option value="">Tous les états</option>
        {ETATS.map((e) => <option key={e} value={e}>{CONTENT_STATUS_LABEL[e]}</option>)}
      </select>
      <button className="min-h-10 rounded-xl bg-primary px-4 text-sm font-bold text-white hover:bg-primary-dark">Rechercher</button>
      {(q || etat) && <Link href={adresse(base, fixes)} className="px-2 text-sm font-semibold text-ink-2 hover:text-primary">Effacer</Link>}
    </form>
  );
}

export function PagesListe({ base, page, total, params }: { base: string; page: number; total: number; params: Record<string, string | undefined> }) {
  const pages = nbPages(total);
  if (pages <= 1) return null;
  const lien = (p: number) => adresse(base, { ...params, page: p > 1 ? String(p) : undefined });
  const L = "inline-flex min-h-10 items-center font-bold text-primary hover:underline";
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 border-t border-line px-5 py-2 text-sm">
      {page > 1 ? <Link href={lien(page - 1)} rel="prev" className={L}>← Précédents</Link> : <span />}
      <span className="text-xs text-muted">{fmtNumber((page - 1) * PAR_PAGE + 1)}–{fmtNumber(Math.min(page * PAR_PAGE, total))} sur {fmtNumber(total)}</span>
      {page < pages ? <Link href={lien(page + 1)} rel="next" className={L}>Suivants →</Link> : <span />}
    </nav>
  );
}

type Ligne = { id: string; type: ContentType; title: string; slug: string; status: ContentStatus; ownerProfile: { displayName: string; user: { role: string } } | null };

/** Modifier, Voir, Publier, Retirer. Retirer la publication d'un membre lui envoie un e-mail : on demande le motif. */
export function ActionsContenu({ c }: { c: Ligne }) {
  const membre = c.ownerProfile?.user.role === "USER";
  return (
    <div className="flex flex-nowrap justify-end gap-2">
      <EditLink id={c.id} />
      {c.status === "PUBLISHED" ? (
        <Link href={contentHref(c.type, c.slug)} className={BTN_LIGNE}>Voir</Link>
      ) : c.status === "IN_MODERATION" ? (
        <Link href={`/admin/moderation?voir=contenus#${c.id}`} className={BTN_LIGNE}>Relire</Link>
      ) : (
        <ActionButton action={setContentStatusAction} fields={{ id: c.id, status: "PUBLISHED" }} label="Publier" tone="primary" />
      )}
      {(c.status === "PUBLISHED" || c.status === "DRAFT" || c.status === "SCHEDULED") && (
        membre ? (
          <MotifDialog
            action={removePublicationAction}
            fields={{ id: c.id }}
            label="Retirer"
            titre={`Retirer « ${c.title} » du site ?`}
            aide={`${c.ownerProfile!.displayName} reçoit un e-mail avec votre message et pourra corriger. Vous pourrez remettre la publication en ligne.`}
            placeholder="Exemple : cette annonce contient un numéro de téléphone."
            bouton="Retirer du site"
          />
        ) : (
          <ActionButton action={setContentStatusAction} fields={{ id: c.id, status: "ARCHIVED" }} label="Retirer" confirm={`Retirer « ${c.title} » du site ? Vous pourrez le remettre en ligne.`} />
        )
      )}
    </div>
  );
}
