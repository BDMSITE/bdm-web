import { del, put } from "@vercel/blob";

/* Fichiers publics du site : photos de profil, visuels, documents PDF, images de pub.
   Le coffre Vercel Blob est privé, car il garde aussi les CV et les sauvegardes : il refuse tout
   dépôt « public ». Ces fichiers sont donc déposés en privé, puis servis par /fichiers/<dossier>/<nom>
   (app/fichiers), limité aux dossiers ci-dessous. */

export const DOSSIERS_PUBLICS = ["profils", "contenus", "documents", "pub"] as const;
const PREFIXE = "/fichiers/";

/** Dépose un fichier et renvoie son adresse sur le site. */
export async function deposer(dossier: (typeof DOSSIERS_PUBLICS)[number], nom: string, file: File, contentType: string): Promise<string> {
  const r = await put(`${dossier}/${nom}`, file, { access: "private", contentType, addRandomSuffix: true });
  return PREFIXE + r.pathname;
}

/** Efface un fichier déposé sur le site ; une image venue d'une autre adresse web est ignorée. */
export async function effacer(adresse: string | null | undefined) {
  if (!adresse?.startsWith(PREFIXE) || !process.env.BLOB_READ_WRITE_TOKEN) return;
  await del(adresse.slice(PREFIXE.length)).catch((e) => console.error("[fichiers] suppression impossible", e));
}
