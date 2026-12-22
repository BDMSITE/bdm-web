import { get } from "@vercel/blob";
import { DOSSIERS_PUBLICS } from "@/lib/fichiers";

/* Sert les fichiers publics déposés sur le site (voir lib/fichiers.ts). Seuls les dossiers publics
   sont lisibles : jamais les CV ni les sauvegardes, qui sont dans le même coffre privé. */

const TYPES: Record<string, string> = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml", pdf: "application/pdf",
};

export async function GET(req: Request, { params }: { params: Promise<{ chemin: string[] }> }) {
  const { chemin } = await params;
  const [dossier, nom] = chemin;
  const type = TYPES[nom?.split(".").pop() ?? ""];
  const introuvable = () => new Response("Introuvable", { status: 404 });
  if (chemin.length !== 2 || !(DOSSIERS_PUBLICS as readonly string[]).includes(dossier) || !/^[\w-][\w.-]*$/.test(nom) || !type) return introuvable();

  const r = await get(`${dossier}/${nom}`, { access: "private" }).catch(() => null);
  if (!r || r.statusCode !== 200) return introuvable();

  // Un SVG ouvert directement pourrait exécuter du code : il est téléchargé (dans une page, il s'affiche).
  const telecharger = type === "image/svg+xml" || new URL(req.url).searchParams.has("download");
  return new Response(r.stream, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(r.blob.size),
      "Content-Disposition": `${telecharger ? "attachment" : "inline"}; filename="${nom}"`,
      // Un jour seulement : un fichier effacé par son auteur ne doit pas rester en copie.
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
    },
  });
}
