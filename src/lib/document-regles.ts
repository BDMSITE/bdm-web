/* Règles communes au formulaire et au serveur. Un envoi complet est limité à 4 Mo (next.config.ts). */
export const DOCUMENT_MAX_MO = 3.5;

export const poids = (octets: number) =>
  octets < 1024 * 1024 ? `${Math.max(1, Math.round(octets / 1024))}\u00a0Ko` : `${(octets / 1024 / 1024).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}\u00a0Mo`;
