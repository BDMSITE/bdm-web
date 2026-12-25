import { Children, isValidElement } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import type { ContentStatus, UserStatus, ContentType } from "@prisma/client";
import { CONTENT_LABEL } from "@/lib/routes";
import { AdminGuide } from "./guide";

/* Briques partagées du back-office. */

/* Boutons : trois niveaux, les mêmes partout. */
export const BTN = "inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold transition-colors duration-150 disabled:opacity-50";
export const BTN_PRINCIPAL = `${BTN} bg-primary text-white hover:bg-primary-dark`;
export const BTN_SIMPLE = `${BTN} border border-line bg-paper text-ink hover:border-primary hover:text-primary-dark`;

export function AdminTopbar({ only }: { only?: string[] }) {
  return (
    <div className="flex items-center gap-3 px-4 pb-3 pt-4 sm:px-8 sm:pt-5">
      <AdminGuide only={only} />
      <Link href="/" className={`${BTN_SIMPLE} ml-auto min-h-11 rounded-full max-sm:w-11 max-sm:px-0`} aria-label="Voir le site">
        <ExternalLink aria-hidden className="h-4 w-4" /> <span className="max-sm:hidden">Voir le site</span>
      </Link>
    </div>
  );
}

export function PageHead({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 max-w-2xl">
        <h1 className="text-balance font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.015em]">{title}</h1>
        {desc && <p className="mt-1.5 text-[0.9375rem] text-ink-2">{desc}</p>}
      </div>
      {/* Un formulaire déplié (data-panneau) prend toute la largeur sous le titre. */}
      {children && <div className="flex flex-wrap items-center gap-2 has-[[data-panneau]]:basis-full">{children}</div>}
    </div>
  );
}

/* Chiffre clé : l'intitulé d'abord, le nombre ensuite. */
export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warn" | "danger" | "ok";
}) {
  const tones = { default: "bg-paper", ok: "bg-paper", warn: "bg-accent", danger: "bg-danger-light" } as const;
  return (
    <div className={`rounded-2xl px-5 py-4 ${tones[tone]}`}>
      <p className="text-sm font-semibold text-ink-2">{label}</p>
      <p className={`mt-1 font-display text-2xl font-extrabold tabular-nums ${tone === "danger" ? "text-danger" : "text-ink"}`}>{value}</p>
      {hint && <p className={`mt-0.5 text-[0.8125rem] ${tone === "warn" ? "text-ink-2" : "text-muted"}`}>{hint}</p>}
    </div>
  );
}

export function Badge({
  tone,
  children,
}: {
  tone: "gray" | "green" | "yellow" | "red" | "blue";
  children: React.ReactNode;
}) {
  const tones = {
    gray: "bg-paper-2 text-ink-2",
    green: "bg-primary-light text-primary-dark",
    yellow: "bg-accent-light text-ink",
    red: "bg-danger-light text-danger",
    blue: "bg-primary-light text-primary-dark",
  } as const;
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold ${tones[tone]}`}>{children}</span>
  );
}

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-2xl bg-paper ${className}`}>
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 pb-3 pt-4">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Th({ children }: { children: React.ReactNode }) {
  return <th scope="col" className="whitespace-nowrap px-3 py-2.5 text-left first:pl-5 last:pr-5 text-[0.8125rem] font-semibold text-muted">{children}</th>;
}

export function Td({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={`px-3 py-3.5 align-middle first:pl-5 last:pr-5 ${className}`}>{children}</td>;
}

/* Intitulés de colonnes repris en CSS sur téléphone : chaque ligne s'y lit comme une fiche. */
function intitules(head: React.ReactNode): React.CSSProperties {
  const racine = isValidElement<{ children?: React.ReactNode }>(head) ? head.props.children : head;
  const vars: Record<string, string> = {};
  Children.toArray(racine).forEach((th, i) => {
    const texte = isValidElement<{ children?: React.ReactNode }>(th) ? th.props.children : null;
    vars[`--c${i + 1}`] = typeof texte === "string" ? JSON.stringify(texte) : '""';
  });
  return vars as React.CSSProperties;
}

export function TableShell({ head, children }: { head: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="border-t border-line md:overflow-x-auto">
      <table className="table-fiches w-full text-sm md:min-w-[640px]" style={intitules(head)}>
        <thead>
          <tr className="border-b border-line">{head}</tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

/* Rangée de choix (liens) : filtre une page par l'adresse, sans script. */
export function Choix({ items, label }: { items: { href: string; label: string; n?: number; actif: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} className="-mx-4 mb-5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
        {items.map((it) => (
          <li key={it.href}>
            <Link
              href={it.href}
              aria-current={it.actif ? "page" : undefined}
              className={`inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm transition-colors duration-150 ${it.actif ? "bg-primary-darker font-bold text-white" : "bg-paper font-semibold text-ink-2 hover:text-ink"}`}
            >
              {it.label}
              {it.n !== undefined && <span className={`tabular-nums ${it.actif ? "text-white/80" : "text-muted"}`}>{it.n}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ---------- Briques ajoutées avec le back-office réel ---------- */

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="border-t border-line px-5 py-9">
      <p className="font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-prose text-sm text-ink-2">{children}</div>}
    </div>
  );
}

export const CONTENT_STATUS_LABEL: Record<ContentStatus, string> = {
  DRAFT: "Brouillon",
  IN_MODERATION: "À valider",
  SCHEDULED: "Programmé",
  PUBLISHED: "En ligne",
  REJECTED: "Supprimé",
  EXPIRED: "Terminé",
  ARCHIVED: "Retiré du site",
};

const CONTENT_STATUS_TONE: Record<ContentStatus, "gray" | "green" | "yellow" | "red" | "blue"> = {
  DRAFT: "gray",
  IN_MODERATION: "yellow",
  SCHEDULED: "blue",
  PUBLISHED: "green",
  REJECTED: "red",
  EXPIRED: "gray",
  ARCHIVED: "gray",
};

/** `passe` : en ligne pour l'équipe, mais déjà invisible pour les visiteurs (date de retrait ou événement passé). */
export function ContentStatusBadge({ status, passe = false }: { status: ContentStatus; passe?: boolean }) {
  if (passe && status === "PUBLISHED") return <Badge tone="gray">Terminé</Badge>;
  return <Badge tone={CONTENT_STATUS_TONE[status]}>{CONTENT_STATUS_LABEL[status]}</Badge>;
}

export const USER_STATUS_LABEL: Record<UserStatus, string> = {
  PENDING_EMAIL: "E-mail à confirmer",
  ACTIVE: "Actif",
  SUSPENDED: "Bloqué",
  DELETED: "Supprimé",
};

const USER_STATUS_TONE: Record<UserStatus, "gray" | "green" | "yellow" | "red" | "blue"> = {
  PENDING_EMAIL: "yellow",
  ACTIVE: "green",
  SUSPENDED: "red",
  DELETED: "gray",
};

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return <Badge tone={USER_STATUS_TONE[status]}>{USER_STATUS_LABEL[status]}</Badge>;
}

/* Types qu'un membre de l'équipe peut créer depuis le back-office (MEMBER_ARTICLE
   reste réservé au guichet Publier) et statuts choisissables à la modification
   (SCHEDULED et EXPIRED existent en base mais ne servent pas : un contenu dont la date est passée
   reste PUBLISHED et `enLigne()` le cache aux visiteurs). */
export const ADMIN_CONTENT_TYPES = ["ARTICLE", "JOB", "INTERNSHIP", "EVENT", "CLASSIFIED", "PLACE", "DEAL", "HELP_REQUEST", "MEMORY_PLACE"] as const;
export type AdminContentType = (typeof ADMIN_CONTENT_TYPES)[number];
export const ADMIN_STATUSES = ["DRAFT", "IN_MODERATION", "PUBLISHED", "REJECTED", "ARCHIVED"] as const;

/* Page admin qui liste un type de contenu (retour après édition). */
export const ADMIN_LIST_HREF: Record<ContentType, string> = {
  ARTICLE: "/admin/redaction",
  MEMBER_ARTICLE: "/admin/redaction",
  JOB: "/admin/emploi",
  INTERNSHIP: "/admin/emploi",
  EVENT: "/admin/services?rubrique=EVENT",
  CLASSIFIED: "/admin/services?rubrique=CLASSIFIED",
  PLACE: "/admin/services?rubrique=PLACE",
  DEAL: "/admin/services?rubrique=DEAL",
  HELP_REQUEST: "/admin/services?rubrique=HELP_REQUEST",
  MEMORY_PLACE: "/admin/memoire",
};

/* Bouton de ligne (tableaux) : plus compact, toujours cliquable au doigt. */
export const BTN_LIGNE = "inline-flex min-h-9 items-center whitespace-nowrap rounded-lg border border-line bg-paper px-3 text-[0.8125rem] font-bold text-ink hover:border-primary hover:text-primary-dark";

/* Lien « Modifier » vers l'édition admin d'un contenu. */
export function EditLink({ id, label = "Modifier", grand = false }: { id: string; label?: string; grand?: boolean }) {
  return (
    <Link href={`/admin/contenus/${id}`} className={grand ? `${BTN_SIMPLE} min-h-11 px-5 text-[0.9375rem]` : BTN_LIGNE}>
      {label}
    </Link>
  );
}

export function TypeBadge({ type }: { type: ContentType }) {
  return <Badge tone="blue">{CONTENT_LABEL[type]}</Badge>;
}

export function fmtDate(d: Date | null | undefined) {
  return d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Porto-Novo" }) : "—";
}

export function fmtDateTime(d: Date | null | undefined) {
  return d
    ? d.toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Porto-Novo" })
    : "—";
}

export function fmtNumber(n: number) {
  return n.toLocaleString("fr-FR");
}

const relatif = new Intl.RelativeTimeFormat("fr", { numeric: "auto" });

/** « il y a 3 jours », « hier », « il y a 20 minutes ». */
export function fmtDepuis(d: Date, maintenant = new Date()) {
  const min = Math.round((d.getTime() - maintenant.getTime()) / 60000);
  if (Math.abs(min) < 1) return "à l'instant";
  if (Math.abs(min) < 60) return relatif.format(min, "minute");
  const h = Math.round(min / 60);
  if (Math.abs(h) < 24) return relatif.format(h, "hour");
  const j = Math.round(h / 24);
  return Math.abs(j) < 60 ? relatif.format(j, "day") : relatif.format(Math.round(j / 30), "month");
}

/* Libellés des actions du journal (AuditLog.action). */
export const AUDIT_ACTION_LABEL: Record<string, string> = {
  "content.publish": "Publication",
  "content.reject": "Refus",
  "content.remove": "Publication de membre supprimée",
  "content.archive": "Retiré du site",
  "content.create": "Création",
  "content.update": "Modification",
  "content.feature": "Épinglé au bandeau",
  "report.close": "Signalement clôturé",
  "report.remove": "Signalement : contenu retiré",
  "celebrity.create": "Personnalité ajoutée",
  "celebrity.update": "Personnalité modifiée",
  "banner.create": "Campagne pub créée",
  "banner.update": "Campagne pub modifiée",
  "banner.status": "Campagne pub : statut",
  "user.2fa_on": "Double authentification activée",
  "user.password_set": "Mot de passe défini",
  "user.2fa_off": "Double authentification désactivée",
  "user.create": "Compte préparé pour quelqu'un",
  "user.update": "Fiche préparée modifiée",
  "user.invite": "Lien de validation envoyé",
  "user.official": "Titre officiel modifié",
  "user.delete": "Compte supprimé par l'équipe",
  "user.suspend": "Compte bloqué",
  "user.reactivate": "Compte débloqué",
  "settings.update": "Réglages du site modifiés",
  "user.role": "Rôle modifié",
  "keyword.create": "Mot-clé ajouté",
  "keyword.rename": "Mot-clé renommé",
  "affiche.update": "Affiche d'accueil modifiée",
  "affiche.remove": "Affiche d'accueil retirée",
  "volet.update": "Photo de l'accueil changée",
  "maintenance.on": "Site fermé aux visiteurs (maintenance)",
  "pro.approve": "Fiche pro validée",
  "pro.revoke": "Fiche pro retirée",
  "maintenance.off": "Site rouvert",
  "section.create": "Section HCBE ajoutée",
  "section.update": "Section HCBE modifiée",
  "section.delete": "Section HCBE supprimée",
  "consulate.create": "Représentation ajoutée",
  "consulate.update": "Représentation modifiée",
  "consulate.delete": "Représentation supprimée",
  "keyword.merge": "Mots-clés fusionnés",
  "keyword.delete": "Mot-clé supprimé",
  "user.block": "Membre bloqué",
  "user.unblock": "Membre débloqué",
  "user.2fa_reset": "Double authentification remise à zéro",
  "expert.approve": "Expert validé",
  "expert.reject": "Expert non retenu",
  "hosting.publish": "Fiche d'accueil publiée",
  "hosting.reject": "Fiche d'accueil refusée",
  "hosting.archive": "Fiche d'accueil retirée",
  "newsletter.compose": "Newsletter composée",
  "newsletter.send": "Newsletter envoyée",
  "export.annuaire": "Export de l'annuaire",
  "membership.paid": "Adhésion HCBE payée",
  "membership.manual": "Adhésion HCBE activée à la main",
  "membership.cancel": "Adhésion HCBE retirée",
  "membership.reminder": "Rappel d'échéance d'adhésion envoyé",
  "export.adhesions": "Export des adhésions",
  "import.invite": "Invitations envoyées",
  "recommendation.publish": "Avis publié",
  "recommendation.reject": "Avis supprimé",
  "reminder.profile": "Rappel « complétez votre profil »",
  "reminder.event": "Rappel d'événement envoyé",
  "celebrity.delete": "Portrait supprimé",
};

/** Sur qui ou sur quoi porte une action de l'historique. */
export function auditDetail(raw: unknown): string | null {
  const m = (raw ?? {}) as Record<string, unknown>;
  const t = (k: string) => (typeof m[k] === "string" && m[k] ? (m[k] as string) : null);
  const n = (k: string) => (typeof m[k] === "number" ? (m[k] as number) : null);
  const quoi = t("title") ?? t("name") ?? t("displayName") ?? t("host") ?? t("email");
  const de = t("from"), a = t("to");
  if (de && a) return [quoi, `${ROLE_LABEL[de] ?? de} → ${ROLE_LABEL[a] ?? a}`].filter(Boolean).join(" : ");
  if (quoi) return quoi;
  if (n("envoyees") !== null) return `${n("envoyees")} envoyée${n("envoyees")! > 1 ? "s" : ""}${n("erreurs") ? `, ${n("erreurs")} en erreur` : ""}`;
  return null;
}

const ROLE_LABEL: Record<string, string> = { USER: "Membre", EDITOR: "Rédaction", MODERATOR: "Modération", REGIE: "Régie", ADMIN: "Administrateur", DRAFT: "Brouillon", IN_MODERATION: "À valider", PUBLISHED: "En diffusion", REJECTED: "Refusée", ARCHIVED: "Archivée" };
