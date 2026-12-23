import type { Prisma } from "@prisma/client";

/** Ce qu'un visiteur peut voir : publié, pas encore retiré (« Visible jusqu'au ») et, pour un
    bon plan, dans sa période de validité. Listes, fiches, recherche, carte, flux et e-mails
    passent tous par ce filtre. */
export function enLigne(now = new Date()) {
  return {
    status: "PUBLISHED" as const,
    AND: [
      { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      {
        OR: [
          { deal: null },
          { deal: { AND: [{ OR: [{ validFrom: null }, { validFrom: { lte: now } }] }, { OR: [{ validTo: null }, { validTo: { gt: now } }] }] } },
        ],
      },
    ],
  } satisfies Prisma.ContentWhereInput;
}
