export type CelebrityLink = { label: string; url: string };

/** Celebrity.links est un Json libre : on ne garde que les liens web valides, trois au plus. */
export function liensPersonnalite(raw: unknown): CelebrityLink[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((l): l is { label?: unknown; url: string } => typeof l === "object" && l !== null && typeof l.url === "string" && /^https?:\/\//i.test(l.url) && URL.canParse(l.url))
    .map((l) => ({ label: typeof l.label === "string" ? l.label : "", url: l.url }))
    .slice(0, 3);
}
