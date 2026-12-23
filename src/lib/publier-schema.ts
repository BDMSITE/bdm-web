import { champsCredit } from "@/lib/credit-photo";
import { z } from "zod";
import { zonedToUtc, isTimezone, DEFAULT_TZ, estTermine, finDuJour } from "@/lib/temps";
import type { ContentType } from "@prisma/client";
import { HELP_CATEGORIES, isHelpKind } from "@/lib/entraide";

/* Validation commune au dépôt (/publier) et à l'édition (/compte/publications/[id])
   d'un contenu membre. Module sans « use server » : les actions l'importent. */

export const PUBLISH_TYPES = ["MEMBER_ARTICLE", "JOB", "INTERNSHIP", "EVENT", "PLACE", "CLASSIFIED", "HELP_REQUEST"] as const;
export type PublishType = (typeof PUBLISH_TYPES)[number];

const vide = (s: unknown) => (typeof s === "string" && s.trim() ? s.trim() : undefined);
const lienWeb = (max: number) => z.preprocess(vide, z.url({ protocol: /^https?$/, error: "Adresse web invalide : elle commence par https://" }).max(max, "Adresse web trop longue").optional());

/** Types dont l'auteur peut choisir le dernier jour en ligne. */
export const DATE_RETRAIT = new Set<ContentType>(["JOB", "INTERNSHIP", "CLASSIFIED", "HELP_REQUEST"]);

/* Champs communs + champs selon le type (nettoyés : chaîne vide → absent). */
export const publishFields = z.object({
  ...champsCredit,
  title: z.string().trim().min(5, "Titre trop court (5 caractères minimum)").max(160, "Titre limité à 160 caractères"),
  excerpt: z.string().trim().max(400, "Chapô limité à 400 caractères"),
  body: z.string().trim().min(30, "Décrivez votre contenu (30 caractères minimum)").max(50_000, "Texte limité à 50 000 caractères"),
  country: z.string().trim().min(1, "Pays obligatoire").max(80),
  city: z.string().trim().min(1, "Ville obligatoire").max(80),
  keywords: z.string().max(500),
  contractType: z.preprocess(vide, z.string().max(40).optional()),
  startsAt: z.preprocess(vide, z.string().optional()),
  endsAt: z.preprocess(vide, z.string().optional()),
  timezone: z.preprocess(vide, z.string().max(64).optional()),
  venue: z.preprocess(vide, z.string().max(200).optional()),
  isOnline: z.string().optional(),
  category: z.preprocess(vide, z.string().max(60).optional()),
  address: z.preprocess(vide, z.string().max(200).optional()),
  price: z.preprocess(vide, z.string().max(60).optional()),
  helpKind: z.preprocess(vide, z.string().max(10).optional()),
  helpCategory: z.preprocess(vide, z.string().max(60).optional()),
  urgent: z.string().optional(),
  salary: z.preprocess(vide, z.string().max(80, "Rémunération limitée à 80 caractères").optional()),
  applyUrl: lienWeb(300),
  ticketUrl: lienWeb(500),
  phone: z.preprocess(vide, z.string().max(40, "Téléphone limité à 40 caractères").optional()),
  hours: z.preprocess(vide, z.string().max(200, "Horaires limités à 200 caractères").optional()),
  expiresAt: z.preprocess(vide, z.string().optional()),
});

export type PublishFields = z.infer<typeof publishFields>;

/** Fuseau de l'événement : celui saisi s'il est valide, sinon Cotonou. */
export function eventTz(tz: string | undefined) {
  return isTimezone(tz) ? tz : DEFAULT_TZ;
}

/* Règles propres à chaque type (contrat, date, lieu, catégorie). */
export function refinePublish(type: ContentType, d: PublishFields, ctx: z.RefinementCtx) {
  if ((type === "JOB" || type === "INTERNSHIP") && !d.contractType) {
    ctx.addIssue({ code: "custom", path: ["contractType"], message: "Type de contrat obligatoire" });
  }
  if (type === "EVENT") {
    const date = d.startsAt ? zonedToUtc(d.startsAt, eventTz(d.timezone)) : null;
    if (!date || Number.isNaN(date.getTime())) ctx.addIssue({ code: "custom", path: ["startsAt"], message: "Date et heure de l'événement obligatoires" });
    if (d.endsAt) {
      const fin = zonedToUtc(d.endsAt, eventTz(d.timezone));
      if (Number.isNaN(fin.getTime())) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "Date de fin invalide" });
      else if (date && fin < date) ctx.addIssue({ code: "custom", path: ["endsAt"], message: "La fin doit suivre le début" });
    }
    if (d.timezone && !isTimezone(d.timezone)) ctx.addIssue({ code: "custom", path: ["timezone"], message: "Fuseau horaire inconnu" });
    if (d.isOnline !== "on" && !d.venue) ctx.addIssue({ code: "custom", path: ["venue"], message: "Indiquez le lieu, ou cochez « en ligne »" });
  }
  if ((type === "PLACE" || type === "CLASSIFIED") && !d.category) {
    ctx.addIssue({ code: "custom", path: ["category"], message: "Catégorie obligatoire" });
  }
  if (type === "HELP_REQUEST") {
    if (!isHelpKind(d.helpKind)) ctx.addIssue({ code: "custom", path: ["helpKind"], message: "Précisez : besoin d'aide ou offre d'aide" });
    if (!d.helpCategory || !(HELP_CATEGORIES as readonly string[]).includes(d.helpCategory)) ctx.addIssue({ code: "custom", path: ["helpCategory"], message: "Choisissez une catégorie d'entraide" });
  }
}

export { parseKeywords, keywordsCreate } from "@/lib/mots-cles";

/* Valeurs des tables de détails selon le type (sans les champs techniques). */
export function detailValues(type: ContentType, d: PublishFields) {
  if (type === "JOB" || type === "INTERNSHIP") return { job: { contractType: d.contractType!, salary: d.salary ?? null } };
  if (type === "EVENT") {
    const tz = eventTz(d.timezone);
    return { event: { startsAt: zonedToUtc(d.startsAt!, tz), endsAt: d.endsAt ? zonedToUtc(d.endsAt, tz) : null, timezone: tz, isOnline: d.isOnline === "on", venue: d.isOnline === "on" ? null : (d.venue ?? null), category: d.category ?? null, ticketUrl: d.ticketUrl ?? null } };
  }
  if (type === "PLACE") return { place: { category: d.category!, address: d.address ?? null, phone: d.phone ?? null, hours: d.hours ?? null } };
  if (type === "CLASSIFIED") return { classified: { category: d.category!, price: d.price ?? null } };
  if (type === "HELP_REQUEST" && isHelpKind(d.helpKind)) return { help: { kind: d.helpKind, category: d.helpCategory!, urgent: d.urgent === "on" } };
  return {};
}

/** Dernier jour en ligne choisi par l'auteur (journée entière, heure de Cotonou). */
export function dateRetrait(type: ContentType, d: PublishFields) {
  return DATE_RETRAIT.has(type) && d.expiresAt ? finDuJour(d.expiresAt) : null;
}

/** Une publication déjà passée serait annoncée « en ligne » sans apparaître nulle part. */
export function datePassee(type: ContentType, d: PublishFields, { evenement = true } = {}) {
  const retrait = dateRetrait(type, d);
  if (retrait && !(retrait > new Date())) return { error: "Cette date est déjà passée : choisissez un jour à venir, ou laissez le champ vide.", champ: "expiresAt" };
  if (type === "EVENT" && evenement) {
    const e = detailValues(type, d).event;
    if (e && estTermine(e)) return { error: "Cet événement est déjà passé : vérifiez la date.", champ: "startsAt" };
  }
  return null;
}
