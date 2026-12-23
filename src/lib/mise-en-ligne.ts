import { enLigne } from "@/lib/en-ligne";
import { after } from "next/server";
import { db } from "@/lib/db";
import { geocode } from "@/lib/geocode";
import { indexContent } from "@/lib/search";
import { numberSetting } from "@/lib/settings";
import { adhesionProposee, isAdherent } from "@/lib/adhesion";
import { notifyHelpVolunteers } from "@/lib/entraide-alertes";

/* Publication directe des membres (décision du 22/12/2026) : un contenu est en ligne dès
   son dépôt, l'équipe supprime après coup ce qui n'est pas conforme. Module serveur. */

/** Après la réponse au membre : point sur la carte, index de recherche, alerte d'entraide. */
export function apresMiseEnLigne(contentId: string, { prevenirVolontaires = false } = {}) {
  after(async () => {
    try {
      const c = await db.content.findUnique({ where: { id: contentId }, select: { lat: true, city: true, country: true } });
      const geo = c && c.lat === null && c.city ? await geocode(c.city, c.country) : null;
      if (geo) await db.content.update({ where: { id: contentId }, data: { lat: geo.lat, lng: geo.lng } });
      await indexContent(contentId).catch(() => {});
      if (prevenirVolontaires) await notifyHelpVolunteers(contentId);
    } catch (e) {
      console.error("[publication] suite de la mise en ligne", e);
    }
  });
}

/** Un contenu que l'équipe a supprimé, refusé ou retiré ne revient en ligne qu'avec son accord,
    même si son auteur le retire puis le republie : la dernière décision du journal fait foi. */
export async function aFaireRelire(contentId: string) {
  const journal = await db.auditLog.findMany({
    where: {
      OR: [
        { entity: "Content", entityId: contentId, action: { in: ["content.publish", "content.remove", "content.reject", "content.archive", "content.update"] } },
        { action: "report.remove", meta: { path: ["contentId"], equals: contentId } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { action: true, meta: true },
  });
  for (const j of journal) {
    if (j.action === "content.publish") return false;
    if (j.action !== "content.update") return true;
    // Fiche modifiée par l'équipe : ne compte que si l'état a changé (`from` présent).
    const m = j.meta as { from?: string; status?: string } | null;
    if (m?.from) return m.status !== "PUBLISHED";
  }
  return false;
}

/** Quota d'offres gratuites (Réglages) : message d'erreur s'il est atteint. Les adhérents n'y sont pas soumis. */
export async function quotaOffresAtteint(userId: string, profileId: string) {
  if ((await adhesionProposee()) && (await isAdherent(userId))) return null;
  const quota = await numberSetting("quota.offres");
  const n = await db.content.count({ where: { ownerProfileId: profileId, type: { in: ["JOB", "INTERNSHIP"] }, OR: [enLigne(), { status: "IN_MODERATION" }] } });
  if (n < quota) return null;
  return `Vous avez déjà ${n} offre${n > 1 ? "s" : ""} en ligne ou en attente : le quota gratuit est de ${quota}. Retirez une offre terminée, ou écrivez au HCBE pour publier davantage.`;
}
