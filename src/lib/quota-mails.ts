import { db } from "./db";
import { numberSetting } from "./settings";

/* E-mails groupés (lettre, alertes, rappels) : une seule limite par jour, partagée entre le
   cron du matin et le bouton « Continuer l'envoi » du back-office. Le compteur du jour vit
   dans RateLimit (purgé après 24 h). Les e-mails de connexion n'y sont pas comptés. */

const cle = () => `mails:${new Date().toISOString().slice(0, 10)}`;

export async function resteMails() {
  const [quota, jour] = await Promise.all([numberSetting("quota.mails.jour"), db.rateLimit.findUnique({ where: { key: cle() }, select: { count: true } })]);
  return Math.max(0, quota - (jour?.count ?? 0));
}

export async function compterMails(n: number) {
  if (n <= 0) return;
  await db.rateLimit.upsert({ where: { key: cle() }, update: { count: { increment: n } }, create: { key: cle(), windowStart: new Date(), count: n } });
}
