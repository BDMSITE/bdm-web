import { SITE_URL } from "@/lib/site-url";

/* Repère les adresses web (et, sur demande, les e-mails) dans un texte saisi à la main.
   Rend des morceaux de données, jamais de HTML : l'affichage reste échappé par React. */

export type Morceau =
  | { type: "texte"; texte: string }
  | { type: "lien"; texte: string; href: string; interne: boolean }
  | { type: "email"; texte: string; href: string };

/* Longueurs bornées et début de mot imposé : un très long texte piégé ne doit pas bloquer la page. */
const MOTIF = /https?:\/\/[^\s<>"«»]{1,2000}|(?<![\w.+-])[\w.+-]{1,64}@[\w-]{1,63}(?:\.[\w-]{1,63}){1,8}/gi;
const LONGUEUR = 42;

/** Retire la ponctuation qui suit l'adresse dans la phrase ; garde une parenthèse ouverte dans l'adresse. */
function sansPonctuation(adresse: string) {
  let fin = adresse.length;
  let enTrop = adresse.split(")").length - adresse.split("(").length;
  for (; fin > 0; fin--) {
    const c = adresse[fin - 1];
    if (c === ")" && enTrop > 0) enTrop--;
    else if (!/[.,;:!?…'’*\]]/.test(c)) break;
  }
  return adresse.slice(0, fin);
}

/** Adresse lisible : le vrai nom du site d'abord, coupée si elle est longue. */
function lisible(url: URL) {
  let chemin = url.pathname + url.search + url.hash;
  try { chemin = decodeURI(chemin); } catch { /* adresse mal encodée : affichée telle quelle */ }
  const complet = (url.host.replace(/^www\./, "") + chemin).replace(/\/$/, "");
  return complet.length > LONGUEUR ? `${complet.slice(0, LONGUEUR - 1)}…` : complet;
}

export function decouperLiens(texte: string, { emails = false } = {}): Morceau[] {
  const morceaux: Morceau[] = [];
  let pos = 0;
  const ajouterTexte = (fin: number) => { if (fin > pos) morceaux.push({ type: "texte", texte: texte.slice(pos, fin) }); };
  for (const m of texte.matchAll(MOTIF)) {
    const brut = sansPonctuation(m[0]);
    if (/^https?:/i.test(brut)) {
      if (!URL.canParse(brut)) continue;
      const url = new URL(brut);
      ajouterTexte(m.index);
      morceaux.push({ type: "lien", texte: lisible(url), href: url.href, interne: url.origin === new URL(SITE_URL).origin });
    } else {
      if (!emails) continue;
      ajouterTexte(m.index);
      morceaux.push({ type: "email", texte: brut, href: `mailto:${brut}` });
    }
    pos = m.index + brut.length;
  }
  ajouterTexte(texte.length);
  return morceaux;
}
