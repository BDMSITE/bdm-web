"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma, type ContentType } from "@prisma/client";
import { membreEquipe } from "@/lib/equipe";
import { db } from "@/lib/db";
import { normalizeCountry, normalizeCity } from "@/lib/pays";
import { zonedToUtc, debutDuJour, finDuJour, estTermine } from "@/lib/temps";
import { sendModerationResult, sendPublicationRemoved, sendProVerified, sendRecommendationNotice, sendMembershipConfirmed, sendPropositionResult } from "@/lib/mail";
import { activerAdhesion, fmtEcheance, PLAN_LABEL } from "@/lib/adhesion";
import { enLigne } from "@/lib/en-ligne";
import { apresMiseEnLigne } from "@/lib/mise-en-ligne";
import { resteMails } from "@/lib/quota-mails";
import { SITE_URL } from "@/lib/site-url";
import { slugify } from "@/lib/slug";
import { imageAdmin } from "@/lib/photo";
import { effacer } from "@/lib/fichiers";
import { documentChoisi, type DocumentJoint } from "@/lib/document";
import { champsCredit, creditPhoto } from "@/lib/credit-photo";
import { indexContent } from "@/lib/search";
import { geocode } from "@/lib/geocode";
import { contentHref, profileHref, SECTION } from "@/lib/routes";
import { publishFields, refinePublish, parseKeywords, keywordsCreate, detailValues } from "@/lib/publier-schema";
import { ADMIN_CONTENT_TYPES, ADMIN_STATUSES } from "@/components/admin/ui";
import { affiche, etatAffiche, AFFICHE_KEY } from "@/lib/affiche";
import { CLES_VOLETS, VOLETS_KEY, photosChoisies } from "@/lib/volets";
import { SOCIAL_NETWORKS, NUMBER_SETTINGS, FLAG_SETTINGS, MAINTENANCE_KEY, MAINTENANCE_MESSAGE_KEY } from "@/lib/settings";
import { countRecipients, issueStats, sendNewsletterBatch } from "@/lib/newsletter";

/* Actions du back-office. Chaque action : session vérifiée (rôle rédaction,
   modération ou admin), entrées validées par zod, écriture tracée dans AuditLog. */

const STAFF = new Set(["EDITOR", "MODERATOR", "ADMIN"]);

export type AdminActionState = { ok?: boolean; error?: string; message?: string };

const requireStaff = () => membreEquipe(STAFF);

const REFUS = { error: "Accès réservé à l'administration." } as const;

const imageRefusee = (e: unknown, champ: string) => ({ error: e instanceof Error ? e.message : "Image impossible à enregistrer.", champ });

function audit(userId: string, action: string, entity: string, entityId: string | null, meta?: Prisma.InputJsonValue) {
  return db.auditLog.create({ data: { userId, action, entity, entityId, meta } });
}

function firstIssue(e: z.ZodError) {
  return e.issues[0]?.message ?? "Données invalides.";
}

/* ---------- Modération : valider / refuser un contenu ---------- */

const moderationSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["publish", "reject"]),
  reason: z.preprocess((s) => (typeof s === "string" && s.trim() ? s.trim() : undefined), z.string().max(600, "Motif limité à 600 caractères").optional()),
});

export async function moderateContentAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = moderationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, decision } = parsed.data;

  const content = await db.content.findUnique({
    where: { id },
    select: { id: true, type: true, slug: true, status: true, title: true, publishedAt: true, ownerProfile: { select: { displayName: true, user: { select: { email: true, status: true } } } } },
  });
  if (!content) return { error: "Contenu introuvable." };
  if (content.status !== "IN_MODERATION") return { error: "Ce contenu n'est plus en modération." };
  const reason = parsed.data.reason ?? null;

  if (decision === "publish") {
    await db.content.update({ where: { id }, data: { status: "PUBLISHED", publishedAt: new Date(), moderationNote: null } });
    await audit(user.id, "content.publish", "Content", id, { title: content.title, type: content.type });
    /* Point sur la carte, recherche ; entraide : les volontaires de la ville sont prévenus la première fois. */
    apresMiseEnLigne(id, { prevenirVolontaires: content.type === "HELP_REQUEST" && !content.publishedAt });
  } else {
    await db.$transaction([
      db.content.update({ where: { id }, data: { status: "REJECTED", moderationNote: reason, featured: false } }),
      db.report.updateMany({ where: { contentId: id, status: "open" }, data: { status: "closed" } }),
    ]);
    await audit(user.id, "content.reject", "Content", id, { title: content.title, type: content.type, reason });
  }
  await indexContent(id).catch(() => {});

  /* L'auteur membre est prévenu par e-mail (pas pour les contenus de la rédaction). */
  const auteur = content.ownerProfile?.user;
  if (auteur && auteur.status === "ACTIVE") {
    await sendModerationResult(auteur.email, {
      title: content.title,
      published: decision === "publish",
      href: `${SITE_URL}${contentHref(content.type, content.slug)}`,
      reason,
      displayName: content.ownerProfile?.displayName ?? "",
    }).catch((e) => console.error("[modération] e-mail impossible", e));
  }

  revalidatePath("/admin");
  revalidatePath("/admin/moderation");
  revalidatePath(SECTION[content.type]);
  revalidatePath(contentHref(content.type, content.slug));
  return { ok: true, message: decision === "publish" ? "Contenu publié." : "Contenu refusé." };
}

/* ---------- Modération : supprimer la publication d'un membre ---------- */

/* Champs nécessaires à une suppression. L'auteur est un membre si son compte n'a pas de rôle d'équipe. */
const A_SUPPRIMER = {
  id: true, type: true, slug: true, status: true, title: true,
  ownerProfile: { select: { displayName: true, user: { select: { email: true, status: true, role: true } } } },
} satisfies Prisma.ContentSelect;
type ASupprimer = Prisma.ContentGetPayload<{ select: typeof A_SUPPRIMER }>;

/* La publication disparaît du site (REJECTED), ses signalements sont clos et l'auteur reçoit le motif.
   Elle reste en base : l'équipe peut la remettre en ligne, l'auteur ne le peut pas seul. */
async function supprimerPublication(userId: string, content: ASupprimer, reason: string | null) {
  await db.$transaction([
    db.content.update({ where: { id: content.id }, data: { status: "REJECTED", moderationNote: reason, featured: false } }),
    db.report.updateMany({ where: { contentId: content.id, status: "open" }, data: { status: "closed" } }),
  ]);
  await audit(userId, "content.remove", "Content", content.id, { title: content.title, type: content.type, from: content.status, reason });
  await indexContent(content.id).catch(() => {});

  const auteur = content.ownerProfile?.user;
  if (auteur?.status === "ACTIVE") {
    await sendPublicationRemoved(auteur.email, { title: content.title, reason, displayName: content.ownerProfile?.displayName ?? "" })
      .catch((e) => console.error("[modération] e-mail impossible", e));
  }
  revalidateContent(content.type, content.slug);
}

/* L'équipe remet en ligne la publication d'un membre qui attendait une relecture ou avait été supprimée : il est prévenu. */
async function prevenirRemiseEnLigne(content: ASupprimer) {
  const auteur = content.ownerProfile?.user;
  if (auteur?.role !== "USER" || auteur.status !== "ACTIVE" || (content.status !== "IN_MODERATION" && content.status !== "REJECTED")) return;
  await sendModerationResult(auteur.email, {
    title: content.title,
    published: true,
    href: `${SITE_URL}${contentHref(content.type, content.slug)}`,
    reason: null,
    displayName: content.ownerProfile?.displayName ?? "",
  }).catch((e) => console.error("[modération] e-mail impossible", e));
}

const removeSchema = z.object({
  id: z.string().min(1),
  reason: z.preprocess((s) => (typeof s === "string" && s.trim() ? s.trim() : undefined), z.string().max(600, "Motif limité à 600 caractères").optional()),
});

export async function removePublicationAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = removeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const content = await db.content.findUnique({ where: { id: parsed.data.id }, select: A_SUPPRIMER });
  if (!content) return { error: "Publication introuvable." };
  if (content.status === "REJECTED") return { error: "Cette publication est déjà supprimée du site." };

  await supprimerPublication(user.id, content, parsed.data.reason ?? null);
  return { ok: true, message: "Publication supprimée du site." };
}

/* ---------- Modération : traiter un signalement ---------- */

const reportSchema = z.object({
  id: z.string().min(1),
  decision: z.enum(["close", "remove"]),
});

export async function resolveReportAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = reportSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, decision } = parsed.data;

  const report = await db.report.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      reason: true,
      content: { select: A_SUPPRIMER },
    },
  });
  if (!report) return { error: "Signalement introuvable." };
  if (report.status !== "open") return { error: "Ce signalement a déjà été traité." };

  if (decision === "remove") {
    const content = report.content;
    if (!content) return { error: "Le contenu signalé n'existe plus : clôturez le signalement sans suite." };
    // La suppression règle aussi les autres signalements ouverts qui visent ce contenu.
    await supprimerPublication(user.id, content, null);
    await audit(user.id, "report.remove", "Report", id, { contentId: content.id, title: content.title, type: content.type, from: content.status, reason: report.reason });
  } else {
    await db.report.update({ where: { id }, data: { status: "closed" } });
    await audit(user.id, "report.close", "Report", id, { contentId: report.content?.id ?? null, title: report.content?.title ?? null, reason: report.reason });
  }

  revalidatePath("/admin");
  revalidatePath("/admin/moderation");
  return { ok: true, message: decision === "remove" ? "Publication supprimée et signalement clôturé." : "Signalement clôturé sans suite." };
}

/* ---------- Publier / archiver un contenu (emploi, services) ---------- */

const statusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["PUBLISHED", "ARCHIVED"]),
});

export async function setContentStatusAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = statusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, status } = parsed.data;

  const content = await db.content.findUnique({ where: { id }, select: { ...A_SUPPRIMER, publishedAt: true, expiresAt: true } });
  if (!content) return { error: "Contenu introuvable." };
  if (content.status === status) return { error: "Le contenu est déjà dans cet état." };

  // Retirer la publication d'un membre = la supprimer : il est prévenu et ne peut pas la remettre seul.
  if (status === "ARCHIVED" && content.ownerProfile?.user.role === "USER") {
    if (content.status === "REJECTED") return { error: "Cette publication est déjà supprimée du site." };
    await supprimerPublication(user.id, content, null);
    return { ok: true, message: "Publication supprimée du site." };
  }

  if (status === "PUBLISHED" && content.expiresAt && content.expiresAt < new Date()) {
    return { error: "Sa date de retrait est passée : cliquez sur « Modifier » pour la changer, puis publiez." };
  }

  await db.content.update({
    where: { id },
    data: status === "PUBLISHED" ? { status, publishedAt: content.publishedAt ?? new Date(), moderationNote: null } : { status, featured: false },
  });
  if (status === "ARCHIVED") await db.report.updateMany({ where: { contentId: id, status: "open" }, data: { status: "closed" } });
  await audit(user.id, status === "PUBLISHED" ? "content.publish" : "content.archive", "Content", id, {
    title: content.title,
    type: content.type,
    from: content.status,
  });
  await indexContent(id).catch(() => {});
  if (status === "PUBLISHED") {
    apresMiseEnLigne(id, { prevenirVolontaires: content.type === "HELP_REQUEST" && !content.publishedAt });
    await prevenirRemiseEnLigne(content);
  }

  revalidateContent(content.type, content.slug);
  return { ok: true, message: status === "PUBLISHED" ? "Contenu publié." : "Contenu retiré du site." };
}

/* ---------- Bandeau « En direct » : épingler / désépingler un contenu ---------- */

const featuredSchema = z.object({ id: z.string().min(1) });

export async function toggleFeaturedAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = featuredSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id } = parsed.data;

  const content = await db.content.findUnique({ where: { id }, select: { id: true, type: true, slug: true, status: true, title: true, featured: true } });
  if (!content) return { error: "Contenu introuvable." };
  const featured = !content.featured;
  if (featured && content.status !== "PUBLISHED") return { error: "Seul un contenu en ligne peut être épinglé." };

  await db.content.update({ where: { id }, data: { featured } });
  await audit(user.id, "content.feature", "Content", id, { title: content.title, type: content.type, featured });
  await indexContent(id).catch(() => {});

  // Le bandeau est rendu dans l'en-tête de toutes les pages publiques.
  revalidatePath("/", "layout");
  revalidatePath("/admin/direct");
  revalidatePath("/admin/redaction");
  revalidatePath(`/admin/contenus/${id}`);
  return { ok: true, message: featured ? "Contenu épinglé dans le bandeau." : "Contenu retiré des épinglés." };
}

/* ---------- Rédaction : nouvel article ---------- */

const articleSchema = z.object({
  ...champsCredit,
  title: z.string().trim().min(5, "Titre trop court (5 caractères minimum)").max(160, "Titre limité à 160 caractères"),
  excerpt: z.string().trim().max(400, "Chapô limité à 400 caractères"),
  body: z.string().trim().min(30, "Le texte de l'article est trop court (30 caractères minimum)").max(50_000, "Article trop long"),
  country: z.string().trim().max(80),
  city: z.string().trim().max(80),
  keywords: z.string().max(500),
  featured: z.preprocess((v) => v === "on", z.boolean()),
  asAuthor: z.preprocess((v) => v === "on", z.boolean()),
  status: z.enum(["DRAFT", "PUBLISHED"]),
});

/* Image et PDF choisis dans un formulaire. Si le PDF est refusé, l'image déjà déposée est effacée. */
async function fichiersChoisis(formData: FormData, actuel?: { cover: string | null } & DocumentJoint) {
  let cover: string | null;
  try { cover = await imageAdmin(formData, "cover", actuel?.cover ?? null); } catch (e) { return { erreur: imageRefusee(e, "cover") }; }
  try {
    return { cover, joint: await documentChoisi(formData, actuel) };
  } catch (e) {
    if (cover !== (actuel?.cover ?? null)) await effacer(cover);
    return { erreur: imageRefusee(e, "document") };
  }
}

async function uniqueSlug(base: string, fallback = "article") {
  const root = slugify(base).slice(0, 80) || fallback;
  let slug = root;
  for (let i = 2; await db.content.findUnique({ where: { slug }, select: { id: true } }); i++) {
    slug = `${root}-${i}`;
  }
  return slug;
}

export async function createArticleAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = articleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const d = parsed.data;

  const profile = d.asAuthor ? await db.profile.findUnique({ where: { userId: user.id }, select: { id: true } }) : null;
  const slug = await uniqueSlug(d.title);

  const fichiers = await fichiersChoisis(formData);
  if (fichiers.erreur) return fichiers.erreur;
  const { cover, joint } = fichiers;

  const created = await db.content.create({
    data: {
      type: "ARTICLE",
      title: d.title,
      slug,
      excerpt: d.excerpt || null,
      body: d.body,
      cover,
      ...creditPhoto(d, cover),
      ...joint,
      country: normalizeCountry(d.country) || null,
      city: normalizeCity(d.city) || null,
      status: d.status,
      featured: d.featured,
      publishedAt: d.status === "PUBLISHED" ? new Date() : null,
      ownerProfileId: profile?.id ?? null,
      keywords: { create: keywordsCreate(parseKeywords(d.keywords)) },
    },
    select: { id: true, slug: true },
  });

  await audit(user.id, "content.create", "Content", created.id, { title: d.title, type: "ARTICLE", status: d.status });
  if (d.status === "PUBLISHED") {
    await indexContent(created.id).catch(() => {});
    apresMiseEnLigne(created.id);
  }

  revalidatePath("/admin");
  revalidatePath("/admin/redaction");
  revalidatePath("/magazine");
  revalidatePath("/");
  return {
    ok: true,
    message: d.status === "PUBLISHED" ? `Article publié : /magazine/${created.slug}` : `Brouillon enregistré (${created.slug}).`,
  };
}

/* ---------- Contenus : création et modification par l'équipe (tous types) ---------- */

/* Les listes ADMIN_CONTENT_TYPES / ADMIN_STATUSES vivent dans components/admin/ui.tsx
   (un module « use server » ne peut exporter que des fonctions). */

const vide = (s: unknown) => (typeof s === "string" && s.trim() ? s.trim() : undefined);
const optText = (max: number) => z.preprocess(vide, z.string().max(max).optional());
const optNumber = z.preprocess(vide, z.coerce.number().optional());
const optUrl = z.preprocess(vide, z.string().url("Adresse web invalide (commencez par https://)").max(500).optional());
const bool = z.preprocess((v) => v === "on" || v === "true", z.boolean());

/* Champs admin = champs du guichet Publier (règles partagées) + champs réservés à
   l'équipe : statut, lieu optionnel pour les articles, coordonnées, image, mise en
   avant, expiration et détails complets des tables JobDetails / EventDetails /
   PlaceDetails / DealDetails. */
const adminFields = publishFields.extend({
  excerpt: z.string().trim().max(400, "Chapô limité à 400 caractères"),
  body: z.string().trim().min(30, "Décrivez le contenu (30 caractères minimum)").max(50_000, "Texte trop long"),
  country: z.string().trim().max(80),
  city: z.string().trim().max(80),
  cover: optUrl,
  lat: optNumber,
  lng: optNumber,
  featured: bool,
  asAuthor: bool,
  expiresAt: z.preprocess(vide, z.string().optional()),
  // emploi
  salary: optText(80),
  applyMode: z.preprocess((v) => v || "relay_email", z.enum(["relay_email", "link", "form"])),
  applyTarget: optText(300),
  // événement
  endsAt: z.preprocess(vide, z.string().optional()),
  ticketUrl: optUrl,
  // adresse / lieu de mémoire
  phone: optText(40),
  hours: optText(200),
  verified: bool,
  // bon plan
  promoCode: optText(60),
  conditions: optText(1000),
  validFrom: z.preprocess(vide, z.string().optional()),
  validTo: z.preprocess(vide, z.string().optional()),
});
type AdminFields = z.infer<typeof adminFields>;

const ARTICLE_TYPES = new Set<string>(["ARTICLE", "MEMBER_ARTICLE"]);

function invalidDate(s: string | undefined) {
  return s !== undefined && (!/^\d{4}-\d{2}-\d{2}/.test(s) || Number.isNaN(new Date(s).getTime()));
}

function refineAdmin(type: ContentType, d: AdminFields, ctx: z.RefinementCtx) {
  // Règles du guichet Publier (contrat, date d'événement, catégorie…)
  refinePublish(type, d, ctx);
  if (!ARTICLE_TYPES.has(type)) {
    if (!d.country) ctx.addIssue({ code: "custom", path: ["country"], message: "Pays obligatoire" });
    if (!d.city) ctx.addIssue({ code: "custom", path: ["city"], message: "Ville obligatoire" });
  }
  if (type === "MEMORY_PLACE" && !d.category) ctx.addIssue({ code: "custom", path: ["category"], message: "Catégorie obligatoire" });
  if ((d.lat === undefined) !== (d.lng === undefined)) ctx.addIssue({ code: "custom", path: ["lat"], message: "Indiquez latitude et longitude ensemble" });
  if (d.lat !== undefined && (d.lat < -90 || d.lat > 90)) ctx.addIssue({ code: "custom", path: ["lat"], message: "Latitude entre -90 et 90" });
  if (d.lng !== undefined && (d.lng < -180 || d.lng > 180)) ctx.addIssue({ code: "custom", path: ["lng"], message: "Longitude entre -180 et 180" });
  if ((type === "JOB" || type === "INTERNSHIP") && d.applyMode === "link" && !d.applyTarget) {
    ctx.addIssue({ code: "custom", path: ["applyTarget"], message: "Indiquez l'adresse web de candidature" });
  }
  if ((type === "JOB" || type === "INTERNSHIP") && d.applyMode === "relay_email" && d.applyTarget && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.applyTarget)) {
    ctx.addIssue({ code: "custom", path: ["applyTarget"], message: "E-mail relais invalide" });
  }
  for (const [path, value] of [["expiresAt", d.expiresAt], ["endsAt", d.endsAt], ["validFrom", d.validFrom], ["validTo", d.validTo]] as const) {
    if (invalidDate(value)) ctx.addIssue({ code: "custom", path: [path], message: "Date invalide" });
  }
  if (type === "EVENT" && d.endsAt && d.startsAt && d.endsAt < d.startsAt) {
    ctx.addIssue({ code: "custom", path: ["endsAt"], message: "La fin doit suivre le début" });
  }
  if (type === "DEAL" && d.validFrom && d.validTo && new Date(d.validTo) < new Date(d.validFrom)) {
    ctx.addIssue({ code: "custom", path: ["validTo"], message: "La fin de validité doit suivre le début" });
  }
}

/* « Retirer du site le 3 » : la fiche reste visible toute la journée du 3, heure de Cotonou. */
const dernierJour = (s: string | undefined) => (s ? finDuJour(s) : null);

/* Valeurs des tables de détails : celles du guichet Publier + champs réservés à l'équipe. */
function adminDetailValues(type: ContentType, d: AdminFields) {
  const base = detailValues(type, d);
  if (base.job) return { job: { ...base.job, salary: d.salary ?? null, applyMode: d.applyMode, applyTarget: d.applyTarget ?? null } };
  if (base.event) return { event: { ...base.event, endsAt: d.endsAt ? zonedToUtc(d.endsAt, base.event.timezone) : null, ticketUrl: d.ticketUrl ?? null } };
  if (base.place) return { place: { ...base.place, phone: d.phone ?? null, hours: d.hours ?? null, verified: d.verified } };
  if (base.classified) return { classified: base.classified };
  if (base.help) return { help: base.help };
  if (type === "MEMORY_PLACE") return { place: { category: d.category!, address: d.address ?? null, phone: d.phone ?? null, hours: d.hours ?? null, verified: d.verified } };
  if (type === "DEAL") return { deal: { promoCode: d.promoCode ?? null, conditions: d.conditions ?? null, validFrom: d.validFrom ? debutDuJour(d.validFrom) : null, validTo: dernierJour(d.validTo) } };
  return {};
}

/* Coordonnées : saisies, sinon géocodage ville + pays (null si échec, jamais d'erreur). */
async function resolveCoords(d: AdminFields) {
  if (d.lat !== undefined && d.lng !== undefined) return { lat: d.lat, lng: d.lng };
  if (!d.city) return { lat: null, lng: null };
  const g = await geocode(d.city, d.country || null);
  return g ?? { lat: null, lng: null };
}

/* Ce qui est enregistré mais ne se verra pas sur le site : on le dit tout de suite. */
function avertissements(d: AdminFields, v: ReturnType<typeof adminDetailValues>, coords: { lat: number | null }) {
  const maintenant = new Date();
  return [
    d.city && coords.lat === null && "Ville introuvable sur la carte : indiquez la latitude et la longitude pour y apparaître.",
    v.event && estTermine(v.event, maintenant) && "Attention : cet événement est déjà passé, il n'apparaît pas dans l'agenda. Vérifiez la date.",
    d.expiresAt && finDuJour(d.expiresAt) < maintenant && "Attention : la date de retrait est déjà passée, les visiteurs ne voient pas cette fiche.",
    v.deal?.validTo && v.deal.validTo < maintenant && "Attention : ce bon plan n'est plus valable, les visiteurs ne le voient pas.",
    v.deal?.validFrom && v.deal.validFrom > maintenant && "Ce bon plan apparaîtra sur le site au début de sa validité.",
  ].filter(Boolean).map((t) => ` ${t}`).join("");
}

function firstIssueWithField(e: z.ZodError) {
  const issue = e.issues[0];
  return { error: issue?.message ?? "Données invalides.", champ: issue ? String(issue.path[0] ?? "") : undefined };
}

export type AdminFormState = AdminActionState & { champ?: string };

function revalidateContent(type: ContentType, slug: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/redaction");
  revalidatePath("/admin/emploi");
  revalidatePath("/admin/services");
  revalidatePath("/admin/memoire");
  revalidatePath("/admin/moderation");
  revalidatePath(SECTION[type]);
  revalidatePath(contentHref(type, slug));
  revalidatePath("/");
}

const createContentSchema = adminFields
  .extend({
    type: z.enum(ADMIN_CONTENT_TYPES, { error: "Type de contenu invalide" }),
    status: z.enum(["DRAFT", "PUBLISHED"]),
  })
  .superRefine((d, ctx) => refineAdmin(d.type, d, ctx));

export async function createContentAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = createContentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssueWithField(parsed.error);
  const d = parsed.data;

  const profile = d.asAuthor ? await db.profile.findUnique({ where: { userId: user.id }, select: { id: true } }) : null;
  const slug = await uniqueSlug(d.title, "contenu");
  const coords = await resolveCoords(d);

  const fichiers = await fichiersChoisis(formData);
  if (fichiers.erreur) return fichiers.erreur;
  const { cover, joint } = fichiers;

  const data: Prisma.ContentCreateInput = {
    type: d.type,
    title: d.title,
    slug,
    excerpt: d.excerpt || null,
    body: d.body,
    cover,
    ...creditPhoto(d, cover),
    ...joint,
    country: normalizeCountry(d.country) || null,
    city: normalizeCity(d.city) || null,
    lat: coords.lat,
    lng: coords.lng,
    status: d.status,
    publishedAt: d.status === "PUBLISHED" ? new Date() : null,
    expiresAt: dernierJour(d.expiresAt),
    featured: d.featured,
    ...(profile && { ownerProfile: { connect: { id: profile.id } } }),
    keywords: { create: keywordsCreate(parseKeywords(d.keywords)) },
  };
  const v = adminDetailValues(d.type, d);
  if (v.job) data.job = { create: v.job };
  if (v.event) data.event = { create: v.event };
  if (v.place) data.place = { create: v.place };
  if (v.classified) data.classified = { create: v.classified };
  if (v.deal) data.deal = { create: v.deal };
  if (v.help) data.help = { create: v.help };

  const created = await db.content.create({ data, select: { id: true, slug: true } });
  if (d.status === "PUBLISHED") apresMiseEnLigne(created.id, { prevenirVolontaires: d.type === "HELP_REQUEST" });

  await audit(user.id, "content.create", "Content", created.id, { title: d.title, type: d.type, status: d.status });
  if (d.status === "PUBLISHED") await indexContent(created.id).catch(() => {});
  revalidateContent(d.type, created.slug);

  const geo = avertissements(d, v, coords);
  return {
    ok: true,
    message: d.status === "PUBLISHED" ? `Contenu publié : ${contentHref(d.type, created.slug)}.${geo}` : `Brouillon enregistré (${created.slug}).${geo}`,
  };
}

const updateContentSchema = adminFields
  .extend({
    id: z.string().trim().min(1).max(64),
    status: z.enum(ADMIN_STATUSES),
  });

export async function updateContentAdminAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const id = String(formData.get("id") ?? "");
  const content = await db.content.findUnique({ where: { id }, select: { ...A_SUPPRIMER, publishedAt: true, lat: true, lng: true, city: true, country: true, cover: true, coverCredit: true, coverSource: true, document: true, documentTitle: true, documentSize: true } });
  if (!content) return { error: "Contenu introuvable." };

  const parsed = updateContentSchema.superRefine((d, ctx) => refineAdmin(content.type, d, ctx)).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssueWithField(parsed.error);
  const d = parsed.data;

  const ville = normalizeCity(d.city) || null;
  const pays = normalizeCountry(d.country) || null;
  /* Ville ou pays changés sans toucher aux coordonnées : l'ancien point sur la carte serait faux. */
  const deplace = ville !== content.city || pays !== content.country;
  const memePoint = d.lat !== undefined && d.lng !== undefined && content.lat !== null && content.lng !== null && Math.abs(d.lat - content.lat) < 1e-6 && Math.abs(d.lng - content.lng) < 1e-6;
  const coords = await resolveCoords(deplace && memePoint ? { ...d, lat: undefined, lng: undefined } : d);
  /* Retirer la publication d'un membre depuis ce formulaire = la supprimer : mêmes suites que le bouton « Supprimer ». */
  const suppression = content.status !== "REJECTED" && content.ownerProfile?.user.role === "USER" && (d.status === "REJECTED" || (d.status === "ARCHIVED" && content.status !== "ARCHIVED"));
  const statut = suppression ? content.status : d.status;
  const fichiers = await fichiersChoisis(formData, content);
  if (fichiers.erreur) return fichiers.erreur;
  const { cover, joint } = fichiers;

  const data: Prisma.ContentUpdateInput = {
    title: d.title,
    excerpt: d.excerpt || null,
    body: d.body,
    cover,
    ...creditPhoto(d, cover, content),
    ...joint,
    country: pays,
    city: ville,
    lat: coords.lat,
    lng: coords.lng,
    status: statut,
    publishedAt: statut === "PUBLISHED" ? (content.publishedAt ?? new Date()) : content.publishedAt,
    ...(statut === "PUBLISHED" && { moderationNote: null }),
    expiresAt: dernierJour(d.expiresAt),
    featured: d.featured && statut === "PUBLISHED",
    keywords: { deleteMany: {}, create: keywordsCreate(parseKeywords(d.keywords)) },
  };
  const v = adminDetailValues(content.type, d);
  if (v.job) data.job = { upsert: { create: v.job, update: v.job } };
  if (v.event) data.event = { upsert: { create: v.event, update: v.event } };
  if (v.place) data.place = { upsert: { create: v.place, update: v.place } };
  if (v.classified) data.classified = { upsert: { create: v.classified, update: v.classified } };
  if (v.deal) data.deal = { upsert: { create: v.deal, update: v.deal } };
  if (v.help) data.help = { upsert: { create: v.help, update: v.help } };

  await db.content.update({ where: { id: content.id }, data });
  if (content.cover !== cover) await effacer(content.cover);
  if (content.document !== joint.document) await effacer(content.document);

  await audit(user.id, "content.update", "Content", content.id, {
    title: d.title,
    type: content.type,
    status: statut,
    ...(statut !== content.status && { from: content.status }),
  });
  if (suppression) await supprimerPublication(user.id, { ...content, title: d.title }, null);
  else if (statut !== "PUBLISHED" && content.status === "PUBLISHED") await db.report.updateMany({ where: { contentId: content.id, status: "open" }, data: { status: "closed" } });
  else if (statut === "PUBLISHED" && content.status !== "PUBLISHED") {
    apresMiseEnLigne(content.id, { prevenirVolontaires: content.type === "HELP_REQUEST" && !content.publishedAt });
    await prevenirRemiseEnLigne({ ...content, title: d.title });
  }
  await indexContent(content.id).catch(() => {});
  revalidateContent(content.type, content.slug);
  revalidatePath(`/admin/contenus/${content.id}`);

  const geo = avertissements(d, v, coords);
  return { ok: true, message: suppression ? "Publication supprimée du site. Son auteur est prévenu par e-mail." : `Modifications enregistrées.${geo}` };
}

/* ---------- Mémoire : nouvelle personnalité (Béninois qui comptent) ---------- */

const celebritySchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(120, "Nom limité à 120 caractères"),
  domain: optText(60),
  bio: z.preprocess(vide, z.string().max(5000, "Biographie limitée à 5 000 caractères").optional()),
  photo: optUrl,
  link1Label: optText(60), link1Url: optUrl,
  link2Label: optText(60), link2Url: optUrl,
  link3Label: optText(60), link3Url: optUrl,
});

type CelebrityFields = z.infer<typeof celebritySchema>;

/* Liens (3 au plus) : seuls ceux qui ont une adresse sont conservés. */
function celebrityLinks(d: CelebrityFields) {
  return (
    [
      [d.link1Label, d.link1Url],
      [d.link2Label, d.link2Url],
      [d.link3Label, d.link3Url],
    ] as const
  )
    .filter(([, url]) => url)
    .map(([label, url]) => ({ label: label ?? "Site", url: url! }));
}

export async function createCelebrityAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = celebritySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssueWithField(parsed.error);
  const d = parsed.data;
  const links = celebrityLinks(d);

  const root = slugify(d.name).slice(0, 80) || "personnalite";
  let slug = root;
  for (let i = 2; await db.celebrity.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${root}-${i}`;

  let photo: string | null;
  try { photo = await imageAdmin(formData, "photo"); } catch (e) { return imageRefusee(e, "photo"); }

  const created = await db.celebrity.create({
    data: { name: d.name, slug, domain: d.domain ?? null, bio: d.bio ?? null, photo, links: links.length ? links : undefined },
    select: { id: true },
  });
  await audit(user.id, "celebrity.create", "Celebrity", created.id, { name: d.name, domain: d.domain ?? null });

  revalidatePath("/admin/memoire");
  revalidatePath("/magazine/beninois-qui-comptent");
  return { ok: true, message: `Fiche « ${d.name} » créée.` };
}

/* ---------- Mémoire : modifier une personnalité (adresse/slug inchangée) ---------- */

const updateCelebritySchema = celebritySchema.extend({ id: z.string().trim().min(1).max(64) });

export async function updateCelebrityAction(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = updateCelebritySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssueWithField(parsed.error);
  const d = parsed.data;

  const existing = await db.celebrity.findUnique({ where: { id: d.id }, select: { id: true, name: true, domain: true, photo: true } });
  if (!existing) return { error: "Fiche introuvable." };
  const links = celebrityLinks(d);

  let photo: string | null;
  try { photo = await imageAdmin(formData, "photo", existing.photo); } catch (e) { return imageRefusee(e, "photo"); }

  await db.celebrity.update({
    where: { id: existing.id },
    data: { name: d.name, domain: d.domain ?? null, bio: d.bio ?? null, photo, links: links.length ? links : Prisma.DbNull },
  });
  if (existing.photo !== photo) await effacer(existing.photo);
  await audit(user.id, "celebrity.update", "Celebrity", existing.id, {
    name: d.name,
    domain: d.domain ?? null,
    ...(existing.name !== d.name && { from: existing.name }),
  });

  revalidatePath("/admin/memoire");
  revalidatePath(`/admin/memoire/personnalites/${existing.id}`);
  revalidatePath("/magazine/beninois-qui-comptent");
  return { ok: true, message: "Modifications enregistrées." };
}

export async function deleteCelebrityAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const id = String(formData.get("id") ?? "");
  const fiche = await db.celebrity.findUnique({ where: { id }, select: { name: true, photo: true } });
  if (!fiche) return { error: "Portrait introuvable." };
  await db.celebrity.delete({ where: { id } });
  await effacer(fiche.photo);
  await audit(user.id, "celebrity.delete", "Celebrity", id, { name: fiche.name });
  revalidatePath("/admin/memoire");
  revalidatePath("/magazine/beninois-qui-comptent");
  return { ok: true, message: `Portrait de ${fiche.name} supprimé.` };
}

/* ---------- Communauté : suspendre / réactiver un compte ---------- */

const userStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

export async function setUserStatusAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = userStatusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, status } = parsed.data;

  if (id === user.id) return { error: "Impossible de modifier votre propre compte." };
  const target = await db.user.findUnique({ where: { id }, select: { id: true, status: true, role: true, email: true, profile: { select: { displayName: true } } } });
  if (!target) return { error: "Compte introuvable." };
  if (target.role === "ADMIN" && user.role !== "ADMIN") return { error: "Seul un administrateur peut agir sur un compte administrateur." };
  if (target.status === "DELETED") return { error: "Ce compte a été supprimé." };
  if (target.status === status) return { error: "Le compte est déjà dans cet état." };

  await db.user.update({ where: { id }, data: { status } });
  await audit(user.id, status === "SUSPENDED" ? "user.suspend" : "user.reactivate", "User", id, { name: target.profile?.displayName ?? target.email, email: target.email, from: target.status });

  revalidatePath("/admin");
  revalidatePath("/admin/communaute");
  revalidatePath("/communaute");
  return { ok: true, message: status === "SUSPENDED" ? "Compte bloqué." : "Compte débloqué." };
}

/* ---------- Équipe : attribution des rôles (administrateur uniquement) ---------- */

const ROLES = ["USER", "EDITOR", "MODERATOR", "REGIE", "ADMIN"] as const;
type RoleCode = (typeof ROLES)[number];
const roleField = z.enum(ROLES, { error: "Rôle invalide" });

const REFUS_ADMIN = { error: "Seul un administrateur peut attribuer les rôles." } as const;

const ROLE_LABEL_ACTION: Record<RoleCode, string> = {
  USER: "Membre",
  EDITOR: "Rédaction",
  MODERATOR: "Modération",
  REGIE: "Régie publicitaire",
  ADMIN: "Administrateur",
};

/* Cœur partagé : garde-fous (son propre rôle ADMIN, dernier ADMIN), écriture, audit. */
async function applyRole(
  actor: { id: string },
  target: { id: string; email: string; role: RoleCode; status: string },
  role: RoleCode,
): Promise<AdminActionState> {
  if (target.status === "DELETED") return { error: "Ce compte a été supprimé." };
  if (target.role === role) return { error: "Ce compte a déjà ce rôle." };
  if (target.id === actor.id && role !== "ADMIN") return { error: "Impossible de retirer votre propre rôle d'administrateur." };
  if (target.role === "ADMIN" && role !== "ADMIN") {
    const admins = await db.user.count({ where: { role: "ADMIN", status: { not: "DELETED" } } });
    if (admins <= 1) return { error: "Impossible de rétrograder le dernier administrateur." };
  }

  await db.user.update({ where: { id: target.id }, data: { role } });
  await audit(actor.id, "user.role", "User", target.id, { email: target.email, from: target.role, to: role });

  revalidatePath("/admin");
  revalidatePath("/admin/parametres");
  revalidatePath("/admin/communaute");
  return { ok: true, message: `Rôle « ${ROLE_LABEL_ACTION[role]} » appliqué. Il prend effet tout de suite.` };
}

const userRoleSchema = z.object({ id: z.string().min(1), role: roleField });

export async function setUserRoleAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return REFUS_ADMIN;

  const parsed = userRoleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, role } = parsed.data;

  const target = await db.user.findUnique({ where: { id }, select: { id: true, email: true, role: true, status: true } });
  if (!target) return { error: "Compte introuvable." };
  return applyRole(user, target, role);
}

/* Ajouter à l'équipe : par e-mail d'un compte ACTIVE existant, avec un rôle d'équipe. */
const addTeamSchema = z.object({
  email: z.email("Adresse e-mail invalide").trim().toLowerCase().max(200),
  role: z.enum(["ADMIN"], { error: "Rôle invalide" }),
});

export async function addTeamMemberAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return REFUS_ADMIN;

  const parsed = addTeamSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { email, role } = parsed.data;

  const target = await db.user.findUnique({ where: { email }, select: { id: true, email: true, role: true, status: true } });
  if (!target) return { error: "Aucun compte avec cette adresse. La personne doit d'abord s'inscrire sur le site." };
  if (target.status !== "ACTIVE") return { error: "Ce compte n'est pas actif (e-mail à confirmer ou compte suspendu)." };
  if (target.role !== "USER") return { error: `Ce compte fait déjà partie de l'équipe (${ROLE_LABEL_ACTION[target.role]}) : modifiez son rôle dans la liste.` };
  return applyRole(user, target, role);
}

/* ---------- Mots-clés : ajout ---------- */

const keywordSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(60, "Nom limité à 60 caractères"),
  family: z.enum(["SECTOR", "PLACE", "THEME"]),
});

export async function createKeywordAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;

  const parsed = keywordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { name, family } = parsed.data;

  const slug = slugify(name);
  if (!slug) return { error: "Nom invalide." };
  const existing = await db.keyword.findUnique({ where: { slug }, select: { name: true } });
  if (existing) return { error: `Le mot-clé « ${existing.name} » existe déjà.` };

  const created = await db.keyword.create({ data: { name, slug, family }, select: { id: true } });
  await audit(user.id, "keyword.create", "Keyword", created.id, { name, family });

  revalidatePath("/admin/mots-cles");
  return { ok: true, message: `Mot-clé « ${name} » ajouté.` };
}

/* ---------- Réglages du site (réseaux sociaux…) : ADMIN seul, sans redéploiement ---------- */

const settingsSchema = z.object({
  ...Object.fromEntries(SOCIAL_NETWORKS.map((n) => [n.key, z.preprocess(vide, z.string().trim().url(`${n.label} : adresse invalide (https://…)`).max(300).optional())])),
  ...Object.fromEntries(
    NUMBER_SETTINGS.map((n) => [
      n.key,
      z.preprocess(vide, z.coerce.number({ error: `${n.label} : nombre attendu` }).int().min(n.min, `${n.label} : minimum ${n.min}`).max(n.max, `${n.label} : maximum ${n.max}`).transform(String).optional()),
    ]),
  ),
});

export async function saveSettingsAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return { error: "Seul un administrateur peut modifier les réglages." };
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const entries = Object.entries(parsed.data) as [string, string | undefined][];
  await db.$transaction(
    entries.map(([key, value]) =>
      value
        ? db.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } })
        : db.siteSetting.deleteMany({ where: { key } }),
    ),
  );
  await audit(user.id, "settings.update", "SiteSetting", null, { keys: entries.filter(([, v]) => v).map(([k]) => k) });
  revalidatePath("/", "layout");
  revalidatePath("/admin/parametres");
  return { ok: true, message: "Réglages enregistrés : visibles immédiatement sur le site." };
}

/* ---------- Newsletter : composer un numéro, lancer l'envoi ---------- */

const composeSchema = z.object({
  subject: z.string().trim().min(5, "Objet trop court (5 caractères minimum)").max(120, "Objet limité à 120 caractères"),
  intro: z.preprocess(vide, z.string().trim().max(800, "Introduction limitée à 800 caractères").optional()),
});

export async function composeNewsletterAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = composeSchema.safeParse({ subject: formData.get("subject"), intro: formData.get("intro") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const ids = formData.getAll("contentIds").map(String).filter(Boolean).slice(0, 30);
  if (ids.length === 0) return { error: "Cochez au moins un contenu à inclure." };
  const n = await db.content.count({ where: { id: { in: ids }, ...enLigne() } });
  if (n !== ids.length) return { error: "Un des contenus cochés n'est plus visible sur le site. Rechargez la page et refaites votre choix." };
  const issue = await db.newsletterIssue.create({ data: { subject: parsed.data.subject, intro: parsed.data.intro ?? null, contentIds: ids, stats: { sent: 0, lastEmail: null, done: false } } });
  await audit(user.id, "newsletter.compose", "NewsletterIssue", issue.id, { title: parsed.data.subject, contents: ids.length });
  revalidatePath("/admin/newsletter");
  return { ok: true, message: `Numéro « ${parsed.data.subject} » enregistré avec ${ids.length} contenu${ids.length > 1 ? "s" : ""}. Lancez l'envoi depuis la liste.` };
}

export async function sendNewsletterAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return { error: "Seul un administrateur peut envoyer la newsletter." };
  const id = String(formData.get("id") ?? "");
  const issue = await db.newsletterIssue.findUnique({ where: { id } });
  if (!issue) return { error: "Numéro introuvable." };
  if (issueStats(issue.stats).done) return { error: "Ce numéro a déjà été envoyé à tout le monde." };
  if (!process.env.BREVO_API_KEY && !process.env.RESEND_API_KEY) return { error: "Aucun service d'e-mail configuré : rien ne peut partir." };
  const total = await countRecipients();
  if (total === 0) return { error: "Aucun abonné confirmé pour l'instant." };
  const budget = await resteMails();
  if (budget === 0) return { error: issue.sentAt ? "La limite d'e-mails du jour est atteinte. La suite partira toute seule demain matin." : "La limite d'e-mails du jour est atteinte. Lancez l'envoi demain." };
  if (!issue.sentAt) await db.newsletterIssue.update({ where: { id }, data: { stats: { ...issueStats(issue.stats), total } } });
  const r = await sendNewsletterBatch(id, budget);
  await audit(user.id, "newsletter.send", "NewsletterIssue", id, { title: issue.subject, sent: r.sent, done: r.done });
  revalidatePath("/admin/newsletter");
  if (r.error) return { error: r.sent ? `${r.error} ${r.sent} e-mail${r.sent > 1 ? "s sont partis" : " est parti"}, la suite partira toute seule demain matin.` : r.error };
  return {
    ok: true,
    message: r.done
      ? `Envoi terminé : ${r.sent} e-mail${r.sent > 1 ? "s" : ""} partis à l'instant.`
      : `${r.sent} e-mail${r.sent > 1 ? "s envoyés" : " envoyé"} à l'instant, la limite du jour est atteinte. Le reste partira automatiquement demain matin.`,
  };
}

/* ---------- Compétences : valider / refuser une proposition d'expert ---------- */

export async function setExpertStatusAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = z.object({ id: z.string().min(1), decision: z.enum(["approve", "reject"]), reason: optText(600) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const p = await db.profile.findUnique({ where: { id: parsed.data.id }, select: { id: true, slug: true, displayName: true, expertStatus: true, user: { select: { email: true, status: true } } } });
  if (!p || p.expertStatus === "NONE") return { error: "Proposition introuvable." };
  const status = parsed.data.decision === "approve" ? "APPROVED" : "REJECTED";
  if (p.expertStatus === status) return { error: "C'est déjà fait." };
  await db.profile.update({ where: { id: p.id }, data: { expertStatus: status, expertAt: new Date() } });
  await audit(user.id, `expert.${parsed.data.decision}`, "Profile", p.id, { name: p.displayName, reason: parsed.data.reason ?? null });
  if (p.user.status === "ACTIVE") {
    await sendPropositionResult(p.user.email, {
      displayName: p.displayName, quoi: "expert", reason: parsed.data.reason ?? null, href: `${SITE_URL}/communaute/competences`,
      decision: status === "APPROVED" ? "validee" : p.expertStatus === "APPROVED" ? "retiree" : "refusee",
    }).catch((e) => console.error("[experts] e-mail impossible", e));
  }
  revalidatePath("/admin/competences");
  revalidatePath("/communaute/competences");
  revalidatePath(`/communaute/membres/${p.slug}`);
  revalidatePath("/compte/competences");
  return { ok: true, message: status === "APPROVED" ? `${p.displayName} apparaît parmi les experts.` : `${p.displayName} n'apparaît pas parmi les experts et reçoit un e-mail.` };
}

/* ---------- Accueil & hébergement : publier / refuser / retirer une fiche ---------- */

export async function setHostingStatusAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = z.object({ id: z.string().min(1), decision: z.enum(["publish", "reject", "archive"]), reason: optText(600) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const f = await db.hostingOffer.findUnique({ where: { id: parsed.data.id }, include: { profile: { select: { slug: true, displayName: true, user: { select: { email: true, status: true } } } } } });
  if (!f) return { error: "Fiche introuvable." };
  const status = { publish: "PUBLISHED", reject: "REJECTED", archive: "ARCHIVED" }[parsed.data.decision] as "PUBLISHED" | "REJECTED" | "ARCHIVED";
  await db.hostingOffer.update({ where: { id: f.id }, data: { status } });
  await audit(user.id, `hosting.${parsed.data.decision}`, "HostingOffer", f.id, { name: `${f.profile.displayName}, ${f.city}`, reason: parsed.data.reason ?? null });
  if (f.status !== status && f.profile.user.status === "ACTIVE") {
    await sendPropositionResult(f.profile.user.email, {
      displayName: f.profile.displayName, quoi: "accueil", reason: parsed.data.reason ?? null, href: `${SITE_URL}/pratique/accueil`,
      decision: ({ PUBLISHED: "validee", REJECTED: "refusee", ARCHIVED: "retiree" } as const)[status],
    }).catch((e) => console.error("[hébergement] e-mail impossible", e));
  }
  revalidatePath("/admin/services");
  revalidatePath("/pratique/accueil");
  revalidatePath("/compte/accueil");
  return { ok: true, message: { PUBLISHED: "Offre publiée.", REJECTED: "Offre refusée.", ARCHIVED: "Offre retirée." }[status] };
}

/* ---------- 2FA : remise à zéro par un administrateur (téléphone perdu) ---------- */

export async function resetTwoFactorAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return { error: "Seul un administrateur peut remettre la double authentification à zéro." };
  const id = String(formData.get("id") ?? "");
  const cible = await db.user.findUnique({ where: { id }, select: { id: true, email: true, twoFactorSecret: true } });
  if (!cible) return { error: "Compte introuvable." };
  if (!cible.twoFactorSecret) return { error: "La double authentification n'est pas activée sur ce compte." };
  await db.user.update({ where: { id }, data: { twoFactorSecret: null } });
  await audit(user.id, "user.2fa_reset", "User", id, { email: cible.email });
  revalidatePath("/admin/parametres");
  return { ok: true, message: "Double authentification désactivée : la personne pourra la réactiver depuis Sécurité." };
}

/* ---------- Mots-clés : renommer, fusionner, supprimer ---------- */

/** Retire ou remplace un identifiant de mot-clé dans toutes les alertes. */
async function rewriteAlerts(fromId: string, toId: string | null) {
  const alerts = await db.alert.findMany({ select: { id: true, keywordIds: true } });
  for (const a of alerts) {
    const ids = Array.isArray(a.keywordIds) ? (a.keywordIds as unknown[]).filter((x): x is string => typeof x === "string") : [];
    if (!ids.includes(fromId)) continue;
    const next = [...new Set(ids.map((x) => (x === fromId ? toId : x)).filter((x): x is string => Boolean(x)))];
    await db.alert.update({ where: { id: a.id }, data: { keywordIds: next } });
  }
}

export async function renameKeywordAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = z.object({ id: z.string().min(1), name: z.string().trim().min(2, "Nom trop court").max(60, "Nom limité à 60 caractères") }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, name } = parsed.data;
  const k = await db.keyword.findUnique({ where: { id }, select: { name: true } });
  if (!k) return { error: "Mot-clé introuvable." };
  const slug = slugify(name);
  const clash = await db.keyword.findFirst({ where: { slug, id: { not: id } }, select: { name: true } });
  if (clash) return { error: `« ${clash.name} » existe déjà : utilisez Fusionner.` };
  await db.keyword.update({ where: { id }, data: { name, slug } });
  await audit(user.id, "keyword.rename", "Keyword", id, { from: k.name, to: name });
  revalidatePath("/admin/mots-cles");
  revalidatePath("/", "layout");
  return { ok: true, message: `Renommé en « ${name} ».` };
}

export async function mergeKeywordAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = z.object({ id: z.string().min(1), targetId: z.string().min(1, "Choisissez le mot-clé de destination.") }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, targetId } = parsed.data;
  if (id === targetId) return { error: "Choisissez un autre mot-clé que lui-même." };
  const [src, dst] = await Promise.all([db.keyword.findUnique({ where: { id }, select: { name: true } }), db.keyword.findUnique({ where: { id: targetId }, select: { name: true } })]);
  if (!src || !dst) return { error: "Mot-clé introuvable." };
  const [contents, profiles] = await Promise.all([
    db.contentKeyword.findMany({ where: { keywordId: id }, select: { contentId: true } }),
    db.profileKeyword.findMany({ where: { keywordId: id }, select: { profileId: true } }),
  ]);
  await db.$transaction([
    ...contents.map((c) => db.contentKeyword.upsert({ where: { contentId_keywordId: { contentId: c.contentId, keywordId: targetId } }, update: {}, create: { contentId: c.contentId, keywordId: targetId } })),
    ...profiles.map((p) => db.profileKeyword.upsert({ where: { profileId_keywordId: { profileId: p.profileId, keywordId: targetId } }, update: {}, create: { profileId: p.profileId, keywordId: targetId } })),
    db.keyword.updateMany({ where: { parentId: id }, data: { parentId: targetId } }),
    db.keyword.delete({ where: { id } }),
  ]);
  await rewriteAlerts(id, targetId);
  await audit(user.id, "keyword.merge", "Keyword", targetId, { from: src.name, to: dst.name, contents: contents.length, profiles: profiles.length });
  revalidatePath("/admin/mots-cles");
  revalidatePath("/", "layout");
  return { ok: true, message: `« ${src.name} » fusionné dans « ${dst.name} » (${contents.length} contenu${contents.length > 1 ? "s" : ""}, ${profiles.length} profil${profiles.length > 1 ? "s" : ""}).` };
}

export async function deleteKeywordAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const id = String(formData.get("id") ?? "");
  const k = await db.keyword.findUnique({ where: { id }, select: { name: true, _count: { select: { contents: true, profiles: true } } } });
  if (!k) return { error: "Mot-clé introuvable." };
  await db.$transaction([db.keyword.updateMany({ where: { parentId: id }, data: { parentId: null } }), db.keyword.delete({ where: { id } })]);
  await rewriteAlerts(id, null);
  await audit(user.id, "keyword.delete", "Keyword", id, { name: k.name, contents: k._count.contents, profiles: k._count.profiles });
  revalidatePath("/admin/mots-cles");
  revalidatePath("/", "layout");
  return { ok: true, message: `« ${k.name} » supprimé.` };
}

/* ---------- Ambassades & consulats ---------- */

const consulateSchema = z.object({
  id: z.preprocess(vide, z.string().optional()),
  country: z.string().trim().min(2, "Pays obligatoire").max(80),
  city: z.string().trim().min(2, "Ville obligatoire").max(80),
  kind: z.enum(["AMBASSADE", "CONSULAT", "CONSULAT_HONORAIRE", "MISSION"], { error: "Type invalide" }),
  name: z.string().trim().min(3, "Nom obligatoire").max(160),
  address: z.preprocess(vide, z.string().max(300).optional()),
  phone: z.preprocess(vide, z.string().max(60).optional()),
  email: z.preprocess(vide, z.email("E-mail invalide").max(120).optional()),
  website: z.preprocess(vide, z.string().url("Site web invalide (https://…)").max(300).optional()),
  hours: z.preprocess(vide, z.string().max(160).optional()),
  notes: z.preprocess(vide, z.string().max(600).optional()),
});

export async function saveConsulateAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = consulateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, ...d } = parsed.data;
  const data = { ...d, country: normalizeCountry(d.country), city: normalizeCity(d.city), address: d.address ?? null, phone: d.phone ?? null, email: d.email ?? null, website: d.website ?? null, hours: d.hours ?? null, notes: d.notes ?? null };
  const row = id ? await db.consulate.update({ where: { id }, data }) : await db.consulate.create({ data });
  await audit(user.id, id ? "consulate.update" : "consulate.create", "Consulate", row.id, { name: row.name, country: row.country });
  revalidatePath("/admin/consulats");
  revalidatePath("/hcbe");
  revalidatePath("/pays", "layout");
  return { ok: true, message: id ? "Représentation mise à jour." : `« ${row.name} » ajoutée : visible sur la page HCBE et la page ${row.country}.` };
}

export async function deleteConsulateAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const id = String(formData.get("id") ?? "");
  const row = await db.consulate.findUnique({ where: { id } });
  if (!row) return { error: "Représentation introuvable." };
  await db.consulate.delete({ where: { id } });
  await audit(user.id, "consulate.delete", "Consulate", id, { name: row.name, country: row.country });
  revalidatePath("/admin/consulats");
  revalidatePath("/hcbe");
  revalidatePath("/pays", "layout");
  return { ok: true, message: `« ${row.name} » supprimée.` };
}

/* ---------- Mode maintenance : ADMIN seul ---------- */

export async function setMaintenanceAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return { error: "Seul un administrateur peut fermer ou rouvrir le site." };
  const on = formData.get("on") === "on";
  const message = String(formData.get("message") ?? "").trim().slice(0, 300);
  await db.$transaction([
    on
      ? db.siteSetting.upsert({ where: { key: MAINTENANCE_KEY }, update: { value: "1" }, create: { key: MAINTENANCE_KEY, value: "1" } })
      : db.siteSetting.deleteMany({ where: { key: MAINTENANCE_KEY } }),
    message
      ? db.siteSetting.upsert({ where: { key: MAINTENANCE_MESSAGE_KEY }, update: { value: message }, create: { key: MAINTENANCE_MESSAGE_KEY, value: message } })
      : db.siteSetting.deleteMany({ where: { key: MAINTENANCE_MESSAGE_KEY } }),
  ]);
  await audit(user.id, on ? "maintenance.on" : "maintenance.off", "SiteSetting", MAINTENANCE_KEY, { message });
  revalidatePath("/", "layout");
  return { ok: true, message: on ? "Site fermé aux visiteurs : ils voient la page d'attente. Vous continuez à voir le site." : "Site rouvert à tous." };
}

/* ---------- Affiche d'accueil ---------- */

const jour = (quoi: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, `Indiquez le ${quoi}`).refine((j) => !Number.isNaN(debutDuJour(j).getTime()), `Indiquez le ${quoi}`);
const afficheSchema = z
  .object({
    texte: z.string().trim().min(5, "Recopiez le texte écrit sur l'affiche").max(600, "Texte limité à 600 caractères"),
    debut: jour("premier jour"),
    fin: jour("dernier jour"),
  })
  .refine((d) => d.fin >= d.debut, "Le dernier jour doit venir après le premier");

export async function saveAfficheAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = afficheSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const avant = await affiche();
  let image: string | null;
  try { image = await imageAdmin(formData, "image", avant?.image ?? null); } catch (e) { return { error: imageRefusee(e, "image").error }; }
  if (!image) return { error: "Choisissez l'image de l'affiche." };

  const value = JSON.stringify({ image, ...parsed.data });
  await db.siteSetting.upsert({ where: { key: AFFICHE_KEY }, update: { value }, create: { key: AFFICHE_KEY, value } });
  if (avant && avant.image !== image) await effacer(avant.image);
  await audit(user.id, "affiche.update", "SiteSetting", AFFICHE_KEY, { debut: parsed.data.debut, fin: parsed.data.fin });
  revalidatePath("/");
  revalidatePath("/admin/affiche");
  const etat = etatAffiche(parsed.data);
  return { ok: true, message: etat === "en-ligne" ? "Affiche en ligne : chaque visiteur la verra en arrivant sur l'accueil." : etat === "a-venir" ? "Affiche enregistrée : elle apparaîtra toute seule le premier jour." : "Affiche enregistrée, mais son dernier jour est déjà passé : les visiteurs ne la voient pas." };
}

export async function removeAfficheAction(): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const avant = await affiche();
  await db.siteSetting.deleteMany({ where: { key: AFFICHE_KEY } });
  await effacer(avant?.image);
  await audit(user.id, "affiche.remove", "SiteSetting", AFFICHE_KEY);
  revalidatePath("/");
  revalidatePath("/admin/affiche");
  return { ok: true, message: "Affiche retirée." };
}

/* ---------- Photos du haut de l'accueil ---------- */

const voletSchema = z.object({ cle: z.enum(CLES_VOLETS, "Photo inconnue"), ...champsCredit });

export async function saveVoletAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = voletSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { cle } = parsed.data;

  const choisies = await photosChoisies();
  const avant = choisies[cle];
  let image: string | null;
  try { image = await imageAdmin(formData, "image", avant?.image ?? null); } catch (e) { return { error: imageRefusee(e, "image").error }; }
  if (!image && !avant) return { error: "Choisissez d'abord une photo." };

  if (image) {
    const c = creditPhoto(parsed.data, image, avant && { cover: avant.image, coverCredit: avant.credit || null, coverSource: avant.source || null });
    choisies[cle] = { image, credit: c.coverCredit ?? "", source: c.coverSource ?? "" };
  } else delete choisies[cle];
  const value = JSON.stringify(choisies);
  await db.siteSetting.upsert({ where: { key: VOLETS_KEY }, update: { value }, create: { key: VOLETS_KEY, value } });
  if (avant && avant.image !== image) await effacer(avant.image);
  await audit(user.id, "volet.update", "SiteSetting", VOLETS_KEY, { photo: cle, origine: !image });
  revalidatePath("/");
  revalidatePath("/legal/mentions-legales");
  revalidatePath("/admin/accueil");
  return { ok: true, message: image ? "Photo enregistrée : elle est en ligne sur l'accueil." : "La photo d'origine est revenue sur l'accueil." };
}

/* ---------- Interrupteurs oui / non : ADMIN seul ---------- */

export async function saveFlagsAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return { error: "Seul un administrateur peut modifier ces réglages." };
  const actifs: string[] = [];
  await db.$transaction(
    FLAG_SETTINGS.map((f) => {
      const on = formData.get(f.key) === "on";
      if (on) actifs.push(f.key);
      return on
        ? db.siteSetting.upsert({ where: { key: f.key }, update: { value: "1" }, create: { key: f.key, value: "1" } })
        : db.siteSetting.deleteMany({ where: { key: f.key } });
    }),
  );
  await audit(user.id, "settings.update", "SiteSetting", null, { flags: actifs });
  revalidatePath("/", "layout");
  return { ok: true, message: "Réglages enregistrés." };
}

/* ---------- Fiches pro : validation par l'équipe ---------- */

export async function setProVerifiedAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = z.object({ id: z.string().min(1), decision: z.enum(["approve", "revoke"]) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const p = await db.profile.findUnique({ where: { userId: parsed.data.id }, select: { id: true, slug: true, displayName: true, user: { select: { email: true, status: true, accountType: true } } } });
  if (!p) return { error: "Profil introuvable." };
  const approve = parsed.data.decision === "approve";
  await db.profile.update({ where: { id: p.id }, data: { proVerifiedAt: approve ? new Date() : null } });
  await audit(user.id, approve ? "pro.approve" : "pro.revoke", "Profile", p.id, { displayName: p.displayName, type: p.user.accountType });
  if (approve && p.user.status === "ACTIVE") {
    await sendProVerified(p.user.email, { displayName: p.displayName, href: `${SITE_URL}/communaute/membres/${p.slug}` }).catch(() => {});
  }
  revalidatePath("/admin/communaute");
  revalidatePath("/communaute", "layout");
  return { ok: true, message: approve ? `Fiche de ${p.displayName} validée : visible dans l'annuaire.` : `Fiche de ${p.displayName} retirée de l'annuaire.` };
}

/* ---------- Sections locales du HCBE ---------- */

const sectionSchema = z.object({
  id: z.preprocess(vide, z.string().optional()),
  country: z.string().trim().min(2, "Pays obligatoire").max(80),
  city: z.preprocess(vide, z.string().max(80).optional()),
  name: z.string().trim().min(2, "Nom obligatoire").max(160),
  description: z.preprocess(vide, z.string().max(600).optional()),
  contactEmail: z.preprocess(vide, z.email("E-mail du responsable invalide").optional()),
  website: z.preprocess(vide, z.string().url("Site invalide (https://…)").max(300).optional()),
});

export async function saveSectionAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = sectionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, contactEmail, ...d } = parsed.data;
  let contactProfileId: string | null = null;
  if (contactEmail) {
    const p = await db.profile.findFirst({ where: { user: { email: contactEmail.toLowerCase(), status: "ACTIVE" } }, select: { id: true } });
    if (!p) return { error: `Aucun membre actif avec l'adresse ${contactEmail} : le responsable doit d'abord avoir un compte activé.` };
    contactProfileId = p.id;
  }
  const data = { country: normalizeCountry(d.country), city: d.city ? normalizeCity(d.city) : null, name: d.name, description: d.description ?? null, website: d.website ?? null, contactProfileId };
  const row = id ? await db.hcbeSection.update({ where: { id }, data }) : await db.hcbeSection.create({ data });
  await audit(user.id, id ? "section.update" : "section.create", "HcbeSection", row.id, { name: row.name, country: row.country });
  revalidatePath("/admin/sections");
  revalidatePath("/hcbe");
  revalidatePath("/pays", "layout");
  return { ok: true, message: id ? "Section mise à jour." : `Section « ${row.name} » ajoutée : visible sur la page HCBE et la page ${row.country}.` };
}

export async function deleteSectionAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const id = String(formData.get("id") ?? "");
  const row = await db.hcbeSection.findUnique({ where: { id } });
  if (!row) return { error: "Section introuvable." };
  await db.hcbeSection.delete({ where: { id } });
  await audit(user.id, "section.delete", "HcbeSection", id, { name: row.name, country: row.country });
  revalidatePath("/admin/sections");
  revalidatePath("/hcbe");
  revalidatePath("/pays", "layout");
  return { ok: true, message: `Section « ${row.name} » supprimée.` };
}

/* ---------- Modération : recommandations entre membres ---------- */

const recoModerationSchema = z.object({ id: z.string().min(1), decision: z.enum(["publish", "reject"]) });

export async function moderateRecommendationAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  const parsed = recoModerationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { id, decision } = parsed.data;
  const reco = await db.recommendation.findUnique({
    where: { id },
    include: {
      author: { select: { profile: { select: { displayName: true } } } },
      profile: { select: { slug: true, displayName: true, user: { select: { email: true, status: true } } } },
      content: { select: { type: true, slug: true } },
    },
  });
  if (!reco) return { error: "Recommandation introuvable." };
  if (decision === "publish") {
    await db.recommendation.update({ where: { id }, data: { status: "PUBLISHED" } });
    await audit(user.id, "recommendation.publish", "Recommendation", id, { profileId: reco.profileId, contentId: reco.contentId });
    if (reco.profile && reco.profile.user.status === "ACTIVE") {
      await sendRecommendationNotice(reco.profile.user.email, {
        prenom: reco.profile.displayName.split(" ")[0],
        auteur: reco.author.profile?.displayName ?? "Un membre",
        text: reco.text,
        href: `${SITE_URL}${profileHref(reco.profile.slug)}`,
      }).catch((e) => console.error("[recommandation] e-mail impossible", e));
    }
  } else {
    await db.recommendation.delete({ where: { id } });
    await audit(user.id, "recommendation.reject", "Recommendation", id, { profileId: reco.profileId, contentId: reco.contentId });
  }
  if (reco.profile) revalidatePath(profileHref(reco.profile.slug));
  if (reco.content) revalidatePath(contentHref(reco.content.type, reco.content.slug));
  revalidatePath("/communaute", "layout");
  revalidatePath("/admin", "layout");
  return { ok: true, message: decision === "publish" ? "Recommandation publiée." : "Recommandation supprimée." };
}

/* ---------- Adhésions HCBE : activation manuelle, retrait ---------- */

const manualMembershipSchema = z.object({
  email: z.email("Adresse e-mail du membre invalide").transform((s) => s.toLowerCase().trim()),
  plan: z.enum(["ANNUEL", "ETUDIANT", "HONNEUR"]),
  montant: z.preprocess((s) => (typeof s === "string" && s.trim() ? s.trim() : undefined), z.string().max(40).optional()),
  note: z.preprocess((s) => (typeof s === "string" && s.trim() ? s.trim() : undefined), z.string().max(300, "Note limitée à 300 caractères").optional()),
});

export async function activateMembershipManualAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return { error: "Seul un administrateur peut activer une adhésion à la main." };
  const parsed = manualMembershipSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { email, plan, montant, note } = parsed.data;
  const membre = await db.user.findUnique({ where: { email }, select: { id: true, status: true, profile: { select: { displayName: true } } } });
  if (!membre || membre.status === "DELETED") return { error: "Aucun compte avec cette adresse." };
  const created = await db.membership.create({
    data: { userId: membre.id, plan, amount: 0, currency: "XOF", displayAmount: plan === "HONNEUR" ? null : (montant ?? null), createdById: user.id, note: note ?? (plan === "HONNEUR" ? "Membre d'honneur" : "Paiement hors ligne") },
    select: { id: true },
  });
  const m = await activerAdhesion(created.id);
  await audit(user.id, "membership.manual", "Membership", created.id, { email, plan, montant: montant ?? null, note: note ?? null });
  if (membre.status === "ACTIVE") {
    await sendMembershipConfirmed(email, {
      prenom: (membre.profile?.displayName ?? "").split(" ")[0] || "cher membre",
      plan: PLAN_LABEL[plan],
      montant: plan === "HONNEUR" ? "" : (montant ?? ""),
      echeance: fmtEcheance(m?.endsAt),
      manuelle: true,
      href: `${SITE_URL}/compte/adhesion`,
    }).catch(() => {});
  }
  revalidatePath("/admin/adhesions");
  revalidatePath("/communaute", "layout");
  return { ok: true, message: `Adhésion de ${membre.profile?.displayName ?? email} activée jusqu'au ${fmtEcheance(m?.endsAt)}.` };
}

export async function cancelMembershipAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const user = await requireStaff();
  if (!user) return REFUS;
  if (user.role !== "ADMIN") return { error: "Seul un administrateur peut retirer une adhésion." };
  const parsed = z.object({ id: z.string().min(1) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const m = await db.membership.findUnique({ where: { id: parsed.data.id }, select: { id: true, status: true, user: { select: { email: true } } } });
  if (!m) return { error: "Adhésion introuvable." };
  if (m.status !== "ACTIVE" && m.status !== "PENDING") return { error: "Cette adhésion n'est plus active." };
  await db.membership.update({ where: { id: m.id }, data: { status: "CANCELLED", note: `Retirée par l'administration le ${new Date().toLocaleDateString("fr-FR")}` } });
  await audit(user.id, "membership.cancel", "Membership", m.id, { email: m.user.email, avant: m.status });
  revalidatePath("/admin/adhesions");
  revalidatePath("/communaute", "layout");
  return { ok: true, message: `Adhésion de ${m.user.email} retirée.` };
}
