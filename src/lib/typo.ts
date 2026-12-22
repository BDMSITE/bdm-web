/* Typographie française : espaces insécables, pour qu'un signe, un montant (« 5 000 € »)
   ou une date (« 20 janvier ») ne soit jamais coupé en fin de ligne. */
const MOIS = "janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre";
const NOMBRES = /(\d) (?=\d{3}(?!\d)|(?:€|%|FCFA|F CFA|euros?)(?![\p{L}\d]))/gu;
const DATES = new RegExp(`(?<!\\d)(\\d{1,2}|1er) (?=(?:${MOIS})(?!\\p{L}))`, "gu");

export const typo = (s: string) =>
  s.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(NOMBRES, "$1\u00a0").replace(DATES, "$1\u00a0");
