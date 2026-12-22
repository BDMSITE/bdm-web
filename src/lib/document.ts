import { put } from "@vercel/blob";
import { DOCUMENT_MAX_MO } from "@/lib/document-regles";
import { slugify } from "@/lib/slug";

/* Document PDF joint à un contenu : affiché page par page sur la fiche, avec un bouton
   « Télécharger ». Mêmes champs dans le back-office et l'espace membre
   (components/site/champ-document.tsx) : `document`, `documentTitle`, `documentRetirer`. */

export type DocumentJoint = { document: string | null; documentTitle: string | null; documentSize: number | null };

const AUCUN: DocumentJoint = { document: null, documentTitle: null, documentSize: null };

/** Fichier envoyé, sinon retrait demandé, sinon le document actuel est gardé (titre modifiable). */
export async function documentChoisi(formData: FormData, actuel: DocumentJoint = AUCUN): Promise<DocumentJoint> {
  const saisi = formData.get("documentTitle");
  const titre = typeof saisi === "string" ? saisi.trim().replace(/\s+/g, " ").slice(0, 120) : "";
  const file = formData.get("document");

  if (file instanceof File && file.size > 0) {
    if (file.size > DOCUMENT_MAX_MO * 1024 * 1024) throw new Error(`Document : ${String(DOCUMENT_MAX_MO).replace(".", ",")} Mo maximum.`);
    // Le nom et le type annoncés ne prouvent rien : un vrai PDF commence par « %PDF- ».
    const debut = new TextDecoder("latin1").decode(await file.slice(0, 1024).arrayBuffer());
    if (!debut.includes("%PDF-")) throw new Error("Document : seul le format PDF est accepté.");
    if (!process.env.BLOB_READ_WRITE_TOKEN) throw new Error("Document : stockage non configuré sur ce serveur.");
    const nom = titre || file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim().slice(0, 120) || "Document";
    const r = await put(`documents/${slugify(nom).slice(0, 60) || "document"}.pdf`, file, { access: "public", contentType: "application/pdf", addRandomSuffix: true });
    return { document: r.url, documentTitle: nom, documentSize: file.size };
  }
  if (!actuel.document || formData.get("documentRetirer") === "on") return AUCUN;
  return { document: actuel.document, documentTitle: titre || actuel.documentTitle, documentSize: actuel.documentSize };
}
