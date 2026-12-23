import type { ContentStatus } from "@prisma/client";
import { estTermine } from "@/lib/temps";

/* Libellé et couleur de chaque statut, vus par le membre (liste + page d'édition). */

export const STATUS: Record<ContentStatus, { label: string; tone: string }> = {
  PUBLISHED: { label: "En ligne", tone: "bg-primary-light text-primary-dark" },
  IN_MODERATION: { label: "En relecture", tone: "bg-accent-light text-ink" },
  DRAFT: { label: "Brouillon", tone: "border border-line bg-paper-2 text-ink-2" },
  SCHEDULED: { label: "Programmé", tone: "bg-accent-light text-ink" },
  REJECTED: { label: "Supprimé par l'équipe", tone: "bg-danger-light text-danger" },
  EXPIRED: { label: "Expiré", tone: "border border-line bg-paper-2 text-ink-2" },
  ARCHIVED: { label: "Retiré", tone: "border border-line bg-paper-2 text-ink-2" },
};

/** « En ligne » en base, mais plus visible (date de retrait passée) ou événement terminé. */
export function etatReel(c: { status: ContentStatus; expiresAt: Date | null; event?: { startsAt: Date; endsAt: Date | null } | null }) {
  if (c.status !== "PUBLISHED") return null;
  if (c.expiresAt && c.expiresAt < new Date()) return "expire" as const;
  return c.event && estTermine(c.event) ? ("termine" as const) : null;
}

export function StatusBadge({ status, fini = null }: { status: ContentStatus; fini?: ReturnType<typeof etatReel> }) {
  const st = fini ? { label: fini === "expire" ? "Expiré" : "Événement terminé", tone: STATUS.EXPIRED.tone } : STATUS[status];
  return <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-bold ${st.tone}`}>{st.label}</span>;
}
