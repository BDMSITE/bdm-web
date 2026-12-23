import { z } from "zod";

/* Crédit d'une photo : auteur et licence, plus l'adresse de la page d'origine.
   Les licences libres (Creative Commons) l'exigent ; affiché sous l'image de la fiche. */

const vide = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.trim() : v);

export const champsCredit = {
  coverCredit: z.preprocess(vide, z.string().max(200, "Crédit photo limité à 200 caractères").optional()),
  coverSource: z.preprocess(vide, z.string().max(500, "Adresse de la photo trop longue").regex(/^https?:\/\/[^\s]+$/i, "Adresse de la photo d'origine invalide (commencez par https://)").optional()),
};

type Credit = { coverCredit: string | null; coverSource: string | null };

/** Crédit à enregistrer. Sans image, pas de crédit ; image changée sans toucher au crédit : l'ancien serait faux. */
export function creditPhoto(d: { coverCredit?: string; coverSource?: string }, cover: string | null, actuel?: Credit & { cover: string | null }): Credit {
  const saisi: Credit = { coverCredit: d.coverCredit ?? null, coverSource: d.coverSource ?? null };
  if (!cover) return { coverCredit: null, coverSource: null };
  if (actuel?.cover && actuel.cover !== cover && saisi.coverCredit === actuel.coverCredit && saisi.coverSource === actuel.coverSource) return { coverCredit: null, coverSource: null };
  return saisi;
}
