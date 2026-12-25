"use server";

import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { signIn } from "@/lib/auth";
import { membreEquipe } from "@/lib/equipe";
import { db } from "@/lib/db";
import { DU_FICHIER } from "@/lib/compte-prepare";
import { compterMails, resteMails } from "@/lib/quota-mails";

/* Invitations des comptes importés : le lien magique d'Auth.js sert de lien
   d'activation (le compte passe ACTIVE au clic). Envoi par lots pour rester
   sous le quota e-mail gratuit (Brevo : 300/jour). */

const STAFF = new Set(["EDITOR", "MODERATOR", "ADMIN"]);
const RELANCE_APRES_JOURS = 7;

export type InviteState = { envoyees?: number; erreurs?: number; error?: string };

export async function sendInvitationsAction(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const user = await membreEquipe(STAFF);
  if (!user) return { error: "Accès réservé à l'administration." };

  const reste = await resteMails();
  if (reste === 0) return { error: "La limite d'e-mails du jour est atteinte. Reprenez demain." };
  const lot = Math.min(Math.max(Number(formData.get("lot") ?? 50) || 50, 1), 250, reste);
  const limite = new Date(Date.now() - RELANCE_APRES_JOURS * 864e5);

  const cibles = await db.user.findMany({
    where: {
      status: "PENDING_EMAIL",
      importedFrom: DU_FICHIER,
      OR: [{ invitedAt: null }, { invitedAt: { lt: limite } }],
    },
    orderBy: [{ invitedAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }],
    take: lot,
    select: { id: true, email: true },
  });

  let envoyees = 0;
  let erreurs = 0;
  for (const u of cibles) {
    try {
      await signIn("resend", { email: u.email, redirect: false, redirectTo: "/compte/profil" });
      await db.user.update({ where: { id: u.id }, data: { invitedAt: new Date() } });
      envoyees++;
    } catch (e) {
      if (!(e instanceof AuthError)) throw e;
      erreurs++;
    }
  }

  await compterMails(envoyees);
  if (envoyees || erreurs) await db.auditLog.create({ data: { userId: user.id, action: "import.invite", entity: "User", entityId: null, meta: { envoyees, erreurs } } });
  revalidatePath("/admin/imports");
  return { envoyees, erreurs };
}
