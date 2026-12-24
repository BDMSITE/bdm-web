import { getSettings } from "./settings";
import { debutDuJour, finDuJour } from "./temps";

/* Affiche d'accueil : une image (vœux, grande annonce) qui s'ouvre une seule fois par visiteur
   quand il arrive sur l'accueil. Une seule à la fois, gérée dans Admin → Diffuser → Affiche
   d'accueil, gardée dans SiteSetting. Les deux jours comptent en entier, à l'heure de Cotonou. */

export const AFFICHE_KEY = "affiche.accueil";

export type Affiche = { image: string; texte: string; debut: string; fin: string };

export async function affiche(): Promise<Affiche | null> {
  const brut = (await getSettings())[AFFICHE_KEY];
  if (!brut) return null;
  try {
    const a = JSON.parse(brut) as Partial<Affiche>;
    return a.image && a.texte && a.debut && a.fin ? (a as Affiche) : null;
  } catch {
    return null;
  }
}

export type EtatAffiche = "a-venir" | "en-ligne" | "terminee";

export function etatAffiche(a: Pick<Affiche, "debut" | "fin">, now = new Date()): EtatAffiche {
  return now < debutDuJour(a.debut) ? "a-venir" : now > finDuJour(a.fin) ? "terminee" : "en-ligne";
}
