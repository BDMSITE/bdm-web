/** Page demandée avant la connexion : chemin interne uniquement, jamais un autre site. */
export function suiteSure(brut: unknown, defaut = "/compte") {
  const s = typeof brut === "string" ? brut : "";
  return /^\/(?![/\\])/.test(s) && s.length < 500 ? s : defaut;
}
/** Garde la page demandée d'une étape de connexion à l'autre. */
export function avecSuite(chemin: string, suite: string) {
  return suite === "/compte" ? chemin : `${chemin}${chemin.includes("?") ? "&" : "?"}callbackUrl=${encodeURIComponent(suite)}`;
}
