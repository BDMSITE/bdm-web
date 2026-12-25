/* Compte préparé par l'équipe pour quelqu'un (Admin → Membres → Créer un compte). Il reste
   PENDING_EMAIL, donc invisible, jusqu'à ce que la personne ouvre son lien ; elle relit alors sa
   fiche et la publie elle-même (« Valider et publier mon profil »). */

/** Valeur de User.importedFrom. */
export const PREPARE_PAR_EQUIPE = "equipe";

/** Comptes de l'ancien fichier du HCBE, sans ceux préparés un par un (invités à part). */
export const DU_FICHIER = { not: null, notIn: [PREPARE_PAR_EQUIPE] };

/** Fiche préparée que la personne n'a pas encore relue : elle n'a jamais choisi sa visibilité. */
export function aValider(p: { visibility: unknown; user: { importedFrom: string | null } }) {
  return p.user.importedFrom === PREPARE_PAR_EQUIPE && typeof (p.visibility as { directory?: unknown } | null)?.directory !== "boolean";
}
