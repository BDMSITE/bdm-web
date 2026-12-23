"use server";

import { enLigne } from "@/lib/en-ligne";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { sendRelayNotification, sendApplicationReceipt, sendExternalApplication } from "@/lib/mail";
import { signToken } from "@/lib/signed-token";
import { contentHref } from "@/lib/routes";
import { SITE_URL as BASE_URL } from "@/lib/site-url";

/* Messagerie relais : jamais d'e-mail exposé. Un message vise un profil
   (fiche membre) ou l'auteur d'un contenu ; la réponse se fait sur le site.
   Candidature : enregistrement + notification au recruteur. */

const MAX_PAR_HEURE = 20;

export type RelayState = { ok?: boolean; error?: string };

const messageSchema = z.object({
  body: z.string().trim().min(10, "Message trop court (10 caractères minimum)").max(3000, "Message limité à 3 000 caractères"),
  toProfileId: z.string().optional(),
  contentId: z.string().optional(),
  parentId: z.string().optional(),
});

async function quota(userId: string) {
  const n = await db.message.count({ where: { fromUserId: userId, createdAt: { gt: new Date(Date.now() - 36e5) } } });
  return n < MAX_PAR_HEURE;
}

export async function sendMessageAction(_prev: RelayState, formData: FormData): Promise<RelayState> {
  const session = await auth();
  if (!session?.user) redirect("/connexion");
  const parsed = messageSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (!(await quota(session.user.id))) return { error: "Vous avez envoyé beaucoup de messages : réessayez dans une heure." };

  let toProfileId = d.toProfileId ?? null;
  let filId = d.parentId ?? null;
  let contentId = d.contentId ?? null;
  if (d.parentId) {
    const parent = await db.message.findUnique({ where: { id: d.parentId }, include: { from: { include: { profile: { select: { id: true } } } }, to: { select: { userId: true } } } });
    if (!parent) return { error: "Conversation introuvable." };
    const isRecipient = parent.to.userId === session.user.id;
    const isSender = parent.fromUserId === session.user.id;
    if (!isRecipient && !isSender) return { error: "Conversation introuvable." };
    toProfileId = isRecipient ? parent.from.profile?.id ?? null : parent.toProfileId;
    contentId = parent.contentId;
    filId = parent.parentId ?? parent.id;
    if (!toProfileId) return { error: "Ce membre n'a plus de profil." };
  } else if (contentId) {
    const c = await db.content.findUnique({ where: { id: contentId }, select: { ownerProfileId: true, ownerProfile: { select: { userId: true } } } });
    /* Le recruteur répond à un candidat depuis « Candidatures reçues », même si l'offre est terminée. */
    const candidat = toProfileId && c?.ownerProfile?.userId === session.user.id
      ? await db.application.findFirst({ where: { contentId, user: { profile: { id: toProfileId } } }, select: { id: true } })
      : null;
    if (!candidat) {
      const visible = await db.content.count({ where: { AND: [{ id: contentId }, enLigne()] } });
      if (!visible || !c?.ownerProfileId) return { error: "Cette publication n'est plus en ligne, ou son auteur n'est pas joignable." };
      toProfileId = c.ownerProfileId;
    }
  }
  if (!toProfileId) return { error: "Destinataire manquant." };

  const to = await db.profile.findUnique({ where: { id: toProfileId }, include: { user: { select: { id: true, email: true, status: true } } } });
  if (!to || to.user.status !== "ACTIVE") return { error: "Ce membre ne peut pas être contacté." };
  if (to.user.id === session.user.id) return { error: "Vous ne pouvez pas vous écrire à vous-même." };
  if (await db.userBlock.findUnique({ where: { blockerId_blockedId: { blockerId: to.user.id, blockedId: session.user.id } } })) {
    return { error: "Ce membre ne souhaite pas recevoir vos messages." };
  }

  const fromProfile = await db.profile.findUnique({ where: { userId: session.user.id }, select: { displayName: true } });
  const content = contentId ? await db.content.findUnique({ where: { id: contentId }, select: { title: true } }) : null;

  const { id } = await db.message.create({
    data: { fromUserId: session.user.id, toProfileId, toUserId: to.user.id, contentId, parentId: filId, body: d.body },
    select: { id: true },
  });

  const fromName = fromProfile?.displayName ?? "Un membre";
  const subject = content ? `Message au sujet de « ${content.title} »` : `Nouveau message de ${fromName}`;
  await sendRelayNotification(to.user.email, fromName, subject, d.body, `${BASE_URL}/compte/messages?fil=${filId ?? id}`).catch(() => {});

  revalidatePath("/compte/messages");
  return { ok: true };
}

const applySchema = z.object({
  contentId: z.string(),
  message: z.string().trim().min(20, "Présentez-vous en quelques lignes (20 caractères minimum)").max(3000),
  cvUrl: z.union([z.literal(""), z.url("Lien du CV invalide")]),
});

export async function applyAction(_prev: RelayState, formData: FormData): Promise<RelayState> {
  const session = await auth();
  if (!session?.user) redirect("/connexion");
  const parsed = applySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const offre = await db.content.findUnique({
    where: { id: d.contentId, ...enLigne(), type: { in: ["JOB", "INTERNSHIP"] } },
    include: { job: true, ownerProfile: { include: { user: { select: { id: true, email: true, status: true } } } } },
  });
  if (!offre) return { error: "Cette offre n'est plus disponible." };
  if (offre.ownerProfile?.user.id === session.user.id) return { error: "Vous êtes l'auteur de cette offre." };

  const me = await db.profile.findUnique({ where: { userId: session.user.id }, select: { displayName: true, cvUrl: true } });
  const cvUrl = d.cvUrl || me?.cvUrl || null;
  /* L'unicité est tenue par la base : deux clics rapprochés ne créent qu'une candidature. */
  const { count } = await db.application.createMany({ data: [{ contentId: d.contentId, userId: session.user.id, message: d.message, cvUrl }], skipDuplicates: true });
  if (!count) return { error: "Vous avez déjà postulé à cette offre." };

  if (offre.ownerProfile?.user.status === "ACTIVE") {
    const texte = `${d.message}${cvUrl ? `\n\nCV : ${cvUrl.startsWith("/") ? BASE_URL + cvUrl : cvUrl}` : ""}`;
    await sendRelayNotification(offre.ownerProfile.user.email, me?.displayName ?? "Un membre", `Candidature : ${offre.title}`, texte, `${BASE_URL}/compte/candidatures-recues`).catch((e) => console.error("[candidature] e-mail au recruteur non parti", e));
  } else if (!offre.ownerProfile && offre.job?.applyMode !== "link") {
    /* Offre publiée par l'équipe : la candidature part par e-mail au recruteur, sinon à l'équipe. */
    const recruteur = offre.job?.applyMode === "relay_email" ? offre.job.applyTarget : null;
    await sendExternalApplication(recruteur, {
      titre: offre.title, nom: me?.displayName ?? "Un membre", email: session.user.email ?? "", message: d.message,
      cv: cvUrl?.startsWith("/api/cv/") ? `${BASE_URL}${cvUrl}?jeton=${signToken({ purpose: "cv", route: cvUrl }, 60 * 86400)}` : cvUrl,
      href: `${BASE_URL}${contentHref(offre.type, offre.slug)}`,
    }).catch((e) => console.error("[candidature] e-mail au recruteur non parti", e));
  }

  if (session.user.email) {
    await sendApplicationReceipt(session.user.email, { title: offre.title, url: `${BASE_URL}${contentHref(offre.type, offre.slug)}`, recruiter: offre.ownerProfile?.displayName ?? "le recruteur" }).catch(() => {});
  }

  revalidatePath("/compte/candidatures");
  revalidatePath(contentHref(offre.type, offre.slug));
  return { ok: true };
}

/* Statut d'une candidature, mis à jour par le recruteur (propriétaire de l'offre). */
const APPLICATION_STATUSES = ["sent", "viewed", "interview", "declined"] as const;

export async function setApplicationStatusAction(_prev: RelayState, formData: FormData): Promise<RelayState> {
  const session = await auth();
  if (!session?.user) redirect("/connexion");
  const parsed = z.object({ applicationId: z.string().min(1), status: z.enum(APPLICATION_STATUSES) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Statut invalide." };
  const app = await db.application.findFirst({
    where: { id: parsed.data.applicationId, content: { ownerProfile: { userId: session.user.id } } },
    select: { id: true },
  });
  if (!app) return { error: "Candidature introuvable." };
  await db.application.update({ where: { id: app.id }, data: { status: parsed.data.status } });
  revalidatePath("/compte/candidatures-recues");
  revalidatePath("/compte/candidatures");
  return { ok: true };
}

/* Bloquer / débloquer un membre. */
export async function blockUserAction(_prev: RelayState, formData: FormData): Promise<RelayState> {
  const session = await auth();
  if (!session?.user) redirect("/connexion");
  const blockedId = String(formData.get("userId") ?? "");
  if (!blockedId || blockedId === session.user.id) return { error: "Membre invalide." };
  const cible = await db.user.findUnique({ where: { id: blockedId }, select: { id: true } });
  if (!cible) return { error: "Membre introuvable." };
  await db.userBlock.upsert({ where: { blockerId_blockedId: { blockerId: session.user.id, blockedId } }, update: {}, create: { blockerId: session.user.id, blockedId } });
  revalidatePath("/compte/messages");
  return { ok: true };
}

export async function unblockUserAction(_prev: RelayState, formData: FormData): Promise<RelayState> {
  const session = await auth();
  if (!session?.user) redirect("/connexion");
  const blockedId = String(formData.get("userId") ?? "");
  await db.userBlock.deleteMany({ where: { blockerId: session.user.id, blockedId } });
  revalidatePath("/compte/messages");
  return { ok: true };
}
