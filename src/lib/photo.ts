import { put, del } from "@vercel/blob";

/* Photos de profil : Blob public Vercel, 2 Mo, JPG / PNG / WebP. */

const PHOTO_MAX = 2 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Nouvelle photo ou null si rien n'est envoyé. Lève une erreur lisible sinon. */
export async function uploadPhoto(profileId: string, file: FormDataEntryValue | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  const ext = PHOTO_TYPES[file.type];
  if (!ext) throw new Error("Photo : format accepté JPG, PNG ou WebP.");
  if (file.size > PHOTO_MAX) throw new Error("Photo : 2 Mo maximum.");
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("Photo : stockage non configuré sur ce serveur.");
  const r = await put(`profils/${profileId}-${Date.now()}.${ext}`, file, { access: "public", contentType: file.type, addRandomSuffix: true });
  return r.url;
}

export async function removePhotoBlob(url: string | null | undefined) {
  if (url && url.includes(".public.blob.vercel-storage.com/") && process.env.BLOB_READ_WRITE_TOKEN) await del(url).catch(() => {});
}

const COVER_MAX = 3 * 1024 * 1024;

/** Visuel d'un contenu (annonce, événement, adresse, article membre) : Blob public, 3 Mo. */
export async function uploadCover(file: FormDataEntryValue | null): Promise<string | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  const ext = PHOTO_TYPES[file.type];
  if (!ext) throw new Error("Visuel : format accepté JPG, PNG ou WebP.");
  if (file.size > COVER_MAX) throw new Error("Visuel : 3 Mo maximum.");
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("Visuel : stockage non configuré sur ce serveur.");
  const r = await put(`contenus/${Date.now()}.${ext}`, file, { access: "public", contentType: file.type, addRandomSuffix: true });
  return r.url;
}

/** Image choisie dans le back-office (components/admin/champ-image.tsx) : fichier envoyé,
    sinon adresse web, sinon retrait demandé, sinon l'image actuelle est gardée. */
export async function imageAdmin(formData: FormData, name: string, actuelle: string | null = null): Promise<string | null> {
  const envoyee = await uploadCover(formData.get(`${name}Fichier`));
  if (envoyee) return envoyee;
  const adresse = formData.get(name);
  if (typeof adresse === "string" && adresse.trim()) {
    if (!/^https?:\/\/[^\s]+$/i.test(adresse.trim())) throw new Error("Adresse de l'image invalide (commencez par https://).");
    return adresse.trim();
  }
  return formData.get(`${name}Retirer`) === "on" ? null : actuelle;
}
