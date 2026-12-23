import type { ContentStatus, Prisma } from "@prisma/client";
import { idsContenus } from "./sans-accent";
import { pageParam, un, type Param } from "./params";

/* Listes de contenus du back-office (articles, offres, agenda, lieux de mémoire…) :
   même recherche, même filtre d'état et mêmes pages partout. */

export const PAR_PAGE = 50;
const ETATS = ["PUBLISHED", "DRAFT", "IN_MODERATION", "ARCHIVED", "REJECTED"] as const satisfies ContentStatus[];

export type ParamsListe = { q?: Param; etat?: Param; page?: Param };

export async function lireListe(sp: ParamsListe) {
  const q = (un(sp.q) ?? "").slice(0, 80);
  const etat = ETATS.find((e) => e === un(sp.etat));
  const where: Prisma.ContentWhereInput = { ...(etat && { status: etat }), ...(q && { id: { in: await idsContenus(q, { tous: true }) } }) };
  return { q, etat, page: pageParam(sp.page), where };
}

export const nbPages = (total: number) => Math.max(1, Math.ceil(total / PAR_PAGE));

/** Champs lus pour chaque ligne et ses boutons. */
export const LIGNE = {
  id: true, type: true, title: true, slug: true, status: true, publishedAt: true, expiresAt: true, city: true, country: true,
  ownerProfile: { select: { displayName: true, user: { select: { role: true } } } },
} satisfies Prisma.ContentSelect;
