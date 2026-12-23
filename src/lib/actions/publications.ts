"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { uploadCover } from "@/lib/photo";
import { effacer } from "@/lib/fichiers";
import { documentChoisi, type DocumentJoint } from "@/lib/document";
import { creditPhoto } from "@/lib/credit-photo";
import { normalizeCountry, normalizeCity } from "@/lib/pays";
import { indexContent } from "@/lib/search";
import { aFaireRelire, apresMiseEnLigne, quotaOffresAtteint } from "@/lib/mise-en-ligne";
import { SECTION, contentHref } from "@/lib/routes";
import { estTermine } from "@/lib/temps";
import { publishFields, refinePublish, parseKeywords, keywordsCreate, detailValues, dateRetrait, datePassee, DATE_RETRAIT } from "@/lib/publier-schema";

/* Espace membre — mes publications : modifier, retirer, republier.
   Chaque action exige une session et ne touche qu'aux contenus dont le
   profil de l'utilisateur connecté est propriétaire. */

export type PublicationState = { error?: string; champ?: string; ok?: boolean; message?: string };

const idSchema = z.object({ id: z.string().trim().min(1).max(64) });

async function requireUserId() {
  const session = await auth();
  if (!session?.user) redirect("/connexion?callbackUrl=/compte/publications");
  const compte = await db.user.findUnique({ where: { id: session.user.id }, select: { status: true } });
  if (compte?.status !== "ACTIVE") redirect("/connexion");
  return session.user.id;
}

/* Le contenu n'est chargé que s'il appartient au membre connecté. */
async function ownedContent(id: string, userId: string) {
  return db.content.findFirst({
    where: { id, ownerProfile: { userId } },
    select: { id: true, type: true, slug: true, status: true, publishedAt: true, cover: true, coverCredit: true, coverSource: true, document: true, documentTitle: true, documentSize: true, city: true, country: true, ownerProfileId: true, expiresAt: true, event: { select: { startsAt: true, endsAt: true } }, job: { select: { applyMode: true } } },
  });
}

async function afterChange(content: { id: string; type: Parameters<typeof contentHref>[0]; slug: string }) {
  await indexContent(content.id).catch(() => {});
  revalidatePath("/compte");
  revalidatePath("/compte/publications");
  revalidatePath(`/compte/publications/${content.id}`);
  revalidatePath("/compte/favoris");
  revalidatePath(SECTION[content.type]);
  revalidatePath(contentHref(content.type, content.slug));
}

/* --- Modifier --------------------------------------------------------- */

export async function updateContentAction(_prev: PublicationState, formData: FormData): Promise<PublicationState> {
  const userId = await requireUserId();

  const idParsed = idSchema.safeParse({ id: formData.get("id") });
  if (!idParsed.success) return { error: "Contenu introuvable." };

  const content = await ownedContent(idParsed.data.id, userId);
  if (!content) return { error: "Contenu introuvable." };

  const schema = publishFields.superRefine((d, ctx) => refinePublish(content.type, d, ctx));
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.message, champ: String(issue.path[0] ?? "") };
  }
  const d = parsed.data;
  const passee = datePassee(content.type, d, { evenement: false });
  if (passee) return passee;
  const expiree = Boolean(content.expiresAt && content.expiresAt < new Date());
  /* Repousser la date d'une offre expirée la remet en ligne : le quota s'applique. */
  if (expiree && content.status === "PUBLISHED" && (content.type === "JOB" || content.type === "INTERNSHIP") && content.ownerProfileId) {
    const quota = await quotaOffresAtteint(userId, content.ownerProfileId);
    if (quota) return { error: quota, champ: "expiresAt" };
  }

  // Un contenu supprimé par l'équipe attend son accord après correction ; sinon le statut ne bouge pas.
  const aRelire = content.status === "REJECTED";
  const country = normalizeCountry(d.country);
  const city = normalizeCity(d.city);
  const demenage = city !== content.city || country !== content.country;

  let cover: string | null | undefined;
  try {
    const nouveau = await uploadCover(formData.get("cover"));
    if (nouveau) cover = nouveau;
    else if (formData.get("removeCover") === "on") cover = null;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Visuel impossible à enregistrer.", champ: "cover" };
  }
  let joint: DocumentJoint;
  try {
    joint = await documentChoisi(formData, content);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Document impossible à enregistrer.", champ: "document" };
  }

  const data: Prisma.ContentUpdateInput = {
    title: d.title,
    ...(cover !== undefined && { cover }),
    ...creditPhoto(d, cover === undefined ? content.cover : cover, content),
    ...joint,
    excerpt: d.excerpt || null,
    body: d.body,
    country,
    city,
    ...(demenage && { lat: null, lng: null }),
    ...(aRelire && { status: "IN_MODERATION" }),
    ...(DATE_RETRAIT.has(content.type) && { expiresAt: dateRetrait(content.type, d) }),
    keywords: { deleteMany: {}, create: keywordsCreate(parseKeywords(d.keywords)) },
  };

  const v = detailValues(content.type, d);
  if (v.job) {
    /* Champ vidé : retour au formulaire du site. Un autre mode, choisi par l'équipe, reste en place. */
    const mode = d.applyUrl ? { applyMode: "link", applyTarget: d.applyUrl } : content.job?.applyMode === "link" ? { applyMode: "form", applyTarget: null } : {};
    data.job = { upsert: { create: { applyMode: "form", ...v.job, ...mode }, update: { ...v.job, ...mode } } };
  }
  if (v.event) data.event = { upsert: { create: v.event, update: v.event } };
  if (v.place) data.place = { upsert: { create: v.place, update: v.place } };
  if (v.classified) data.classified = { upsert: { create: v.classified, update: v.classified } };
  if (v.help) data.help = { upsert: { create: v.help, update: v.help } };

  await db.content.update({ where: { id: content.id }, data });
  if (cover !== undefined && content.cover !== cover) await effacer(content.cover);
  if (content.document !== joint.document) await effacer(content.document);
  await afterChange(content);
  if (content.status === "PUBLISHED" && demenage) apresMiseEnLigne(content.id);

  if (aRelire || content.status === "IN_MODERATION") return { ok: true, message: "Modifications envoyées : l'équipe les relit avant la remise en ligne." };
  return { ok: true, message: content.status === "PUBLISHED" ? "Modifications enregistrées et visibles sur le site." : "Modifications enregistrées." };
}

/* --- Retirer de la ligne (archiver) ------------------------------------ */

export async function withdrawContentAction(_prev: PublicationState, formData: FormData): Promise<PublicationState> {
  const userId = await requireUserId();

  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return { error: "Contenu introuvable." };

  const content = await ownedContent(parsed.data.id, userId);
  if (!content) return { error: "Contenu introuvable." };
  if (content.status === "ARCHIVED" || content.status === "REJECTED") return { error: "Ce contenu n'est déjà plus en ligne." };

  await db.content.update({ where: { id: content.id }, data: { status: "ARCHIVED" } });
  await afterChange(content);
  return { ok: true, message: "Contenu retiré de la ligne." };
}

/* --- Republier (archivé → en ligne, ou relecture si l'équipe l'avait retiré) --- */

export async function republishContentAction(_prev: PublicationState, formData: FormData): Promise<PublicationState> {
  const userId = await requireUserId();

  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return { error: "Contenu introuvable." };

  const content = await ownedContent(parsed.data.id, userId);
  if (!content) return { error: "Contenu introuvable." };
  if (content.status !== "ARCHIVED") return { error: "Seul un contenu retiré peut être republié." };

  if (content.expiresAt && content.expiresAt < new Date()) return { error: "La date de fin est passée : ouvrez « Modifier », choisissez une nouvelle date, puis republiez." };
  if (content.event && estTermine(content.event)) return { error: "Cet événement est passé : ouvrez « Modifier », changez sa date, puis republiez." };
  if (await aFaireRelire(content.id)) {
    await db.content.update({ where: { id: content.id }, data: { status: "IN_MODERATION" } });
    await afterChange(content);
    return { ok: true, message: "Demande envoyée : l'équipe avait retiré ce contenu, elle le relit avant de le remettre en ligne." };
  }
  if ((content.type === "JOB" || content.type === "INTERNSHIP") && content.ownerProfileId) {
    const quota = await quotaOffresAtteint(userId, content.ownerProfileId);
    if (quota) return { error: quota };
  }
  await db.content.update({ where: { id: content.id }, data: { status: "PUBLISHED", publishedAt: content.publishedAt ?? new Date(), ...(content.type === "HELP_REQUEST" && { help: { update: { resolvedAt: null } } }) } });
  await afterChange(content);
  apresMiseEnLigne(content.id);
  return { ok: true, message: "Votre contenu est de nouveau en ligne." };
}

/* --- Entraide : marquer une demande comme résolue ------------------------ */

export async function resolveHelpAction(_prev: PublicationState, formData: FormData): Promise<PublicationState> {
  const userId = await requireUserId();
  const idParsed = idSchema.safeParse({ id: formData.get("id") });
  if (!idParsed.success) return { error: "Contenu introuvable." };
  const content = await ownedContent(idParsed.data.id, userId);
  if (!content || content.type !== "HELP_REQUEST") return { error: "Demande introuvable." };
  await db.content.update({
    where: { id: content.id },
    data: { status: "ARCHIVED", help: { upsert: { create: { kind: "NEED", category: "Autre", resolvedAt: new Date() }, update: { resolvedAt: new Date() } } } },
  });
  await afterChange(content);
  return { ok: true, message: "Merci ! La demande est marquée résolue et retirée de la rubrique Entraide." };
}
