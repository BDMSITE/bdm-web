/** Date affichée à l'heure de Cotonou (« 3 janvier 2027 »). */
export const fmtDate = (d: Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) =>
  d ? d.toLocaleDateString("fr-FR", { timeZone: "Africa/Porto-Novo", ...opts }) : "";
