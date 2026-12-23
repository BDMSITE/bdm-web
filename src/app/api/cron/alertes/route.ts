import { enLigne } from "@/lib/en-ligne";
import { NextResponse } from "next/server";
import type { ContentType } from "@prisma/client";
import { db } from "@/lib/db";
import { sendAlertDigest } from "@/lib/mail";
import { contentHref, CONTENT_LABEL } from "@/lib/routes";
import { SITE_URL as BASE } from "@/lib/site-url";
import { compterMails, resteMails } from "@/lib/quota-mails";
import { completerPositions } from "@/lib/positions";
import { pendingIssues, sendNewsletterBatch } from "@/lib/newsletter";
import { weeklyDigest, profileReminders, monthlyHcbeReport, eventReminders, expireMemberships, membershipReminders } from "@/lib/rappels";

/* Alertes par mots-clés : chaque matin (cron Vercel), pour chaque alerte,
   les contenus publiés depuis le dernier envoi qui portent un de ses mots-clés
   et sont d'un type suivi. Un e-mail par membre, rien s'il n'y a rien. */

export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const now = new Date();
  let budget = await resteMails();

  /* Chaque jour : rappels de la veille aux participants d'événements. */
  const evenements = await eventReminders(budget);
  budget -= evenements;

  /* Adhésions HCBE : échues → « Échue », rappel unique 30 jours avant l'échéance (jamais de prélèvement). */
  const adhesionsEchues = await expireMemberships().catch((e) => { console.error("[adhesion] expiration impossible", e); return 0; });
  const rappelsAdhesion = await membershipReminders(Math.min(budget, 100));
  budget -= rappelsAdhesion;
  await compterMails(evenements + rappelsAdhesion);

  const alerts = await db.alert.findMany({ orderBy: { lastSentAt: { sort: "asc", nulls: "first" } }, include: { user: { select: { email: true, status: true, name: true } } } });
  let envoyes = 0, sansNouveaute = 0;
  const parMembre = new Map<string, { email: string; items: { title: string; href: string; label: string }[]; alertIds: string[] }>();

  for (const a of alerts) {
    if (a.user.status !== "ACTIVE") continue;
    const since = a.lastSentAt ?? a.createdAt;
    const keywordIds = (a.keywordIds as string[]) ?? [];
    const types = ((a.contentTypes as string[]) ?? []) as ContentType[];
    if (!keywordIds.length || !types.length) continue;
    const contents = await db.content.findMany({
      where: { ...enLigne(now), publishedAt: { gt: since }, type: { in: types }, keywords: { some: { keywordId: { in: keywordIds } } } },
      orderBy: { publishedAt: "desc" },
      take: 200,
      select: { title: true, slug: true, type: true },
    });
    const entry = parMembre.get(a.userId) ?? { email: a.user.email, items: [], alertIds: [] };
    entry.alertIds.push(a.id);
    for (const c of contents) {
      const href = `${BASE}${contentHref(c.type, c.slug)}`;
      if (!entry.items.some((i) => i.href === href)) entry.items.push({ title: c.title, href, label: CONTENT_LABEL[c.type] });
    }
    parMembre.set(a.userId, entry);
  }

  for (const [, m] of parMembre) {
    if (m.items.length === 0) { sansNouveaute++; continue; }
    if (envoyes >= budget) break; // non servis : leur date d'envoi ne bouge pas, ils passent demain
    try {
      await sendAlertDigest(m.email, m.items, `${BASE}/compte/alertes`);
      await db.alert.updateMany({ where: { id: { in: m.alertIds } }, data: { lastSentAt: now } });
      envoyes++;
    } catch (e) {
      console.error("[alertes] envoi impossible", m.email, e);
    }
  }
  budget -= envoyes;
  await compterMails(envoyes);
  console.info(`[alertes] ${alerts.length} alertes, ${envoyes} e-mails envoyés, ${sansNouveaute} membres sans nouveauté`);

  /* Newsletter : les numéros dont l'envoi est entamé continuent dans la limite journalière. */
  let newsletter = 0;
  for (const issue of await pendingIssues()) {
    if (budget <= 0) break;
    const r = await sendNewsletterBatch(issue.id, budget);
    newsletter += r.sent;
    budget -= r.sent; // déjà compté par sendNewsletterBatch
    if (r.error || !r.done) break;
  }
  if (newsletter) console.info(`[newsletter] ${newsletter} e-mails envoyés par le cron`);

  /* Lundi : hebdo « près de chez vous » puis rappels de profil ; 1er du mois : rapport mensuel. */
  let hebdo = 0, rappels = 0, rapport = false;
  if (now.getUTCDay() === 1) {
    hebdo = await weeklyDigest(budget);
    budget -= hebdo;
    rappels = await profileReminders(Math.min(budget, 50));
    budget -= rappels;
    await compterMails(hebdo + rappels);
  }
  if (now.getUTCDate() === 1) rapport = await monthlyHcbeReport().catch((e) => { console.error("[rapport mensuel] impossible", e); return false; });
  /* En dernier, après les e-mails : membres et contenus pas encore placés sur la carte. */
  const positions = await completerPositions().catch((e) => { console.error("[carte] rattrapage impossible", e); return 0; });
  return NextResponse.json({ ok: true, positions, alertes: alerts.length, envoyes, sansNouveaute, newsletter, evenements, adhesionsEchues, rappelsAdhesion, hebdo, rappels, rapport });
}
