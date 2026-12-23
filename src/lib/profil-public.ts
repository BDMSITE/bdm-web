import type { Prisma } from "@prisma/client";

/* Une fiche membre n'existe en ligne que si le compte est actif et que la personne a
   accepté l'annuaire. Partout ailleurs, son nom s'affiche sans lien (sinon : page introuvable). */

export const PROFIL_LIEN = { slug: true, displayName: true, visibility: true, user: { select: { status: true } } } satisfies Prisma.ProfileSelect;

export type ProfilLien = { slug: string; displayName: string; visibility: unknown; user: { status: string } };

export function estPublic(p: { visibility: unknown; user: { status: string } } | null | undefined) {
  return p?.user.status === "ACTIVE" && (p.visibility as { directory?: unknown } | null)?.directory === true;
}
