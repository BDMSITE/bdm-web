/* Paramètres d'adresse (?q=…&page=…) : un visiteur ou un robot peut répéter un paramètre
   (« ?q=a&q=b » donne un tableau) ou écrire n'importe quoi dans « page ». */

export type Param = string | string[] | undefined;

/** Première valeur, sans espaces autour ; undefined si vide. */
export function un(v: Param): string | undefined {
  const s = (Array.isArray(v) ? v[0] : v)?.trim();
  return s || undefined;
}

/** Tous les paramètres d'une page, ramenés à une seule valeur chacun. */
export function simples<K extends string>(sp: Partial<Record<K, Param>>): Partial<Record<K, string>> {
  return Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, un(v as Param)])) as Partial<Record<K, string>>;
}

export function pageParam(v: Param) {
  const n = Number(un(v));
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}
