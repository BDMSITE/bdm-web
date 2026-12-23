"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { uploadCover } from "@/lib/photo";
import { documentChoisi, type DocumentJoint } from "@/lib/document";
import { creditPhoto } from "@/lib/credit-photo";
import { normalizeCountry, normalizeCity } from "@/lib/pays";
import { rateLimit } from "@/lib/ratelimit";
import { SECTION } from "@/lib/routes";
import { apresMiseEnLigne, quotaOffresAtteint } from "@/lib/mise-en-ligne";
import { slugify } from "@/lib/slug";
import { PUBLISH_TYPES, publishFields, refinePublish, parseKeywords, keywordsCreate, detailValues, dateRetrait, datePassee } from "@/lib/publier-schema";

/* Guichet « Publier » : un membre connecté dépose un contenu, en ligne aussitôt et rattaché
   à son profil. L'équipe peut le supprimer ensuite (Admin → Modération).
   Les règles de validation sont partagées avec l'édition (src/lib/publier-schema.ts). */

const schema = publishFields
  .extend({ type: z.enum(PUBLISH_TYPES, { error: "Choisissez un type de contenu" }) })
  .superRefine((d, ctx) => refinePublish(d.type, d, ctx));

const PUBLICATIONS_PAR_JOUR = 10;

export type PublishState = { error?: string; champ?: string };

async function uniqueSlug(title: string) {
  const root = slugify(title).slice(0, 80) || "contenu";
  const taken = await db.content.findMany({ where: { slug: { startsWith: root } }, select: { slug: true } });
  if (taken.length === 0) return root;
  const slugs = new Set(taken.map((t) => t.slug));
  let n = 2;
  while (slugs.has(`${root}-${n}`)) n++;
  return `${root}-${n}`;
}

export async function publishAction(_prev: PublishState, formData: FormData): Promise<PublishState> {
  const session = await auth();
  if (!session?.user) redirect("/connexion?callbackUrl=/publier");

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue.message, champ: String(issue.path[0] ?? "") };
  }
  const d = parsed.data;
  const passee = datePassee(d.type, d);
  if (passee) return passee;

  const profile = await db.profile.findUnique({ where: { userId: session.user.id }, select: { id: true, user: { select: { status: true } } } });
  if (profile && profile.user.status !== "ACTIVE") return { error: "Votre compte est bloqué : vous ne pouvez plus publier. Écrivez au HCBE par le formulaire de contact." };
  if (!profile) return { error: "Votre profil est introuvable : complétez-le dans votre espace avant de publier." };

  if (d.type === "JOB" || d.type === "INTERNSHIP") {
    const quota = await quotaOffresAtteint(session.user.id, profile.id);
    if (quota) return { error: quota, champ: "type" };
  }
  /* Plus de relecture avant la mise en ligne : un garde-fou contre les envois en masse. */
  if (!(await rateLimit(`publier:${session.user.id}`, PUBLICATIONS_PAR_JOUR, 86400))) {
    return { error: `Vous avez déjà publié ${PUBLICATIONS_PAR_JOUR} contenus aujourd'hui : revenez demain.` };
  }

  let cover: string | null = null;
  try {
    cover = await uploadCover(formData.get("cover"));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Visuel impossible à enregistrer.", champ: "cover" };
  }
  let joint: DocumentJoint;
  try {
    joint = await documentChoisi(formData);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Document impossible à enregistrer.", champ: "document" };
  }

  const details: Prisma.ContentCreateInput = {
    type: d.type,
    cover,
    ...creditPhoto(d, cover),
    ...joint,
    title: d.title,
    slug: await uniqueSlug(d.title),
    excerpt: d.excerpt || null,
    body: d.body,
    country: normalizeCountry(d.country),
    city: normalizeCity(d.city),
    status: "PUBLISHED",
    publishedAt: new Date(),
    expiresAt: dateRetrait(d.type, d),
    ownerProfile: { connect: { id: profile.id } },
    keywords: { create: keywordsCreate(parseKeywords(d.keywords)) },
  };

  const v = detailValues(d.type, d);
  if (v.job) details.job = { create: { ...v.job, ...(d.applyUrl ? { applyMode: "link", applyTarget: d.applyUrl } : { applyMode: "form" }) } };
  if (v.event) details.event = { create: v.event };
  if (v.place) details.place = { create: v.place };
  if (v.classified) details.classified = { create: v.classified };
  if (v.help) details.help = { create: v.help };

  const { id } = await db.content.create({ data: details, select: { id: true } });

  /* Entraide : les volontaires sont prévenus pour 2 demandes par jour et par membre au plus. */
  apresMiseEnLigne(id, { prevenirVolontaires: d.type === "HELP_REQUEST" && (await rateLimit(`entraide-alerte:${session.user.id}`, 2, 86400)) });
  revalidatePath("/");
  revalidatePath(SECTION[d.type]);
  revalidatePath("/admin/moderation");

  redirect("/compte/publications?envoye=1");
}
