"use server";

import { debutDuJour, finDuJour } from "@/lib/temps";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deposer, effacer } from "@/lib/fichiers";
import type { BannerSlot, Prisma } from "@prisma/client";
import { membreEquipe } from "@/lib/equipe";
import { db } from "@/lib/db";
import { RUBRIQUES_PUB, SLOTS } from "@/lib/pub-slots";

/* Régie publicitaire : création, modification, mise en ligne, archivage des
   campagnes. Accès : rôle Régie ou Admin. Visuels déposés dans le Blob
   (accès public : une publicité est faite pour être vue). Tout est tracé. */

const REGIE = new Set(["REGIE", "ADMIN"]);
export type RegieState = { ok?: boolean; error?: string; message?: string; champ?: string; id?: string };
const REFUS = { error: "Accès réservé à la régie publicitaire." } as const;

const requireRegie = () => membreEquipe(REGIE);

const vide = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optText = (max: number) => z.preprocess(vide, z.string().trim().max(max).optional());
// Image en ligne, ou déjà sur le site (/pub/…, /fichiers/pub/…).
const optImage = z.preprocess(vide, z.string().trim().regex(/^(https?:\/\/\S+|\/[\w][\w./-]*)$/, "Adresse de l'image invalide").optional());
const hex = z.preprocess(vide, z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur au format #RRGGBB").optional());
const SLOT_CODES = SLOTS.map((s) => s.code) as [string, ...string[]];

const fields = z.object({
  title: z.string().trim().min(2, "Nom de campagne trop court").max(120),
  advertiser: z.string().trim().min(2, "Nom de l'annonceur trop court").max(120),
  slot: z.enum(SLOT_CODES, { error: "Emplacement invalide" }),
  kind: z.enum(["IMAGE", "CARD"]),
  link: z.string().trim().url("Lien invalide (https://…)"),
  alt: z.string().trim().min(3, "Texte alternatif obligatoire (accessibilité)").max(200),
  headline: optText(80),
  tagline: optText(160),
  cta: optText(30),
  bg: hex,
  fg: hex,
  image: optImage,
  imageMobile: optImage,
  photo: optImage,
  place: optText(20),
  rank: z.preprocess(vide, z.coerce.number({ error: "Ordre de l'étape : un nombre de 1 à 20" }).int().min(1, "Ordre de l'étape : un nombre de 1 à 20").max(20, "Ordre de l'étape : un nombre de 1 à 20").optional()),
  photoCredit: optText(200),
  photoSource: z.preprocess(vide, z.string().trim().max(500).regex(/^https?:\/\/\S+$/i, "Page d'origine de la photo : adresse invalide (https://…)").optional()),
  startsAt: z.string().min(1, "Date de début obligatoire"),
  endsAt: z.preprocess(vide, z.string().optional()),
  weight: z.coerce.number().int().min(1).max(10),
  house: z.preprocess((v) => v === "on", z.boolean()),
  status: z.enum(["DRAFT", "IN_MODERATION", "PUBLISHED", "REJECTED", "ARCHIVED"]),
});
type Fields = z.infer<typeof fields>;

function issue(e: z.ZodError): RegieState {
  const i = e.issues[0];
  return { error: i?.message ?? "Données invalides.", champ: i ? String(i.path[0] ?? "") : undefined };
}

async function uploadVisual(file: FormDataEntryValue | null, prefix: string): Promise<string | { error: string } | null> {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!process.env.BLOB_READ_WRITE_TOKEN) return { error: "Dépôt de fichier non activé : indiquez l'adresse d'une image en ligne." };
  if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$/.test(file.type)) return { error: "Visuel : PNG, JPG, WebP, GIF ou SVG." };
  if (file.size > 1.5 * 1024 * 1024) return { error: "Visuel trop lourd (1,5 Mo max.)." };
  const ext = file.type === "image/svg+xml" ? "svg" : file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  return deposer("pub", `${prefix}-${Date.now()}.${ext}`, file, file.type);
}

type Built = { ok: true; data: Prisma.BannerUncheckedCreateInput } | { ok: false; state: RegieState };

type Visuels = { image: string | null; imageMobile: string | null; photo: string | null };

/* Tout est contrôlé avant le moindre dépôt de fichier ; si un fichier est refusé, ceux déjà déposés sont effacés. */
async function buildData(d: Fields, formData: FormData, id: string | undefined): Promise<Built> {
  const refus = (error: string, champ?: string): Built => ({ ok: false, state: { error, champ } });
  const slot = d.slot as BannerSlot;
  /* La campagne couvre ses deux jours limites en entier, à l'heure de Cotonou. */
  const valide = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
  if (!valide(d.startsAt)) return refus("Date de début invalide.", "startsAt");
  if (d.endsAt && !valide(d.endsAt)) return refus("Date de fin invalide.", "endsAt");
  const startsAt = debutDuJour(d.startsAt);
  const endsAt = d.endsAt ? finDuJour(d.endsAt) : null;
  if (endsAt && endsAt < startsAt) return refus("La fin doit suivre le début.", "endsAt");
  if (d.status === "PUBLISHED" && endsAt && endsAt < new Date()) return refus("La date de fin est déjà passée : changez-la pour diffuser la campagne.", "endsAt");
  if (slot === "VOYAGE" && d.kind !== "CARD") return refus("Une étape du voyage se fait en « carte » : photo, titre et logo.");
  if (slot === "VOYAGE" && !d.place) return refus("Donnez un nom à l'étape, par exemple « Visiter Ouidah ».", "place");
  const envoye = (nom: string) => { const f = formData.get(nom); return f instanceof File && f.size > 0; };
  if (d.kind === "IMAGE" && !envoye("imageFile") && !d.image) return refus("Un visuel est obligatoire pour une campagne « image ».", "image");

  const deposes: string[] = [];
  const v: Visuels = { image: d.image ?? null, imageMobile: d.imageMobile ?? null, photo: d.photo ?? null };
  for (const [champ, nom, suffixe] of [["image", "imageFile", ""], ["imageMobile", "imageMobileFile", "-m"], ["photo", "photoFile", "-photo"]] as const) {
    const up = await uploadVisual(formData.get(nom), `${d.slot.toLowerCase()}${suffixe}-${id ?? "new"}`);
    if (up && typeof up === "object") {
      await Promise.all(deposes.map(effacer));
      return { ok: false, state: up };
    }
    if (up) { v[champ] = up; deposes.push(up); }
  }
  const permises = new Set(RUBRIQUES_PUB[slot].map((x) => x.code));
  const sections = [...new Set(formData.getAll("sections").map(String))].filter((s) => permises.has(s));
  return { ok: true, data: {
    title: d.title, advertiser: d.advertiser, slot, kind: d.kind, link: d.link, alt: d.alt,
    headline: d.headline ?? null, tagline: d.tagline ?? null, cta: d.cta ?? null, bg: d.bg ?? null, fg: d.fg ?? null,
    ...v,
    place: slot === "VOYAGE" ? d.place ?? null : null, rank: slot === "VOYAGE" ? d.rank ?? null : null,
    photoCredit: v.photo ? d.photoCredit ?? null : null, photoSource: v.photo ? d.photoSource ?? null : null,
    startsAt, endsAt, weight: d.weight, sections, house: d.house, status: d.status,
  } };
}

/* Visuels remplacés ou retirés : effacés, sauf si une autre campagne s'en sert encore. */
async function effacerAnciens(avant: Visuels, apres: Visuels) {
  const gardes = new Set(Object.values(apres));
  for (const f of Object.values(avant)) {
    if (!f || gardes.has(f)) continue;
    const ailleurs = await db.banner.count({ where: { OR: [{ image: f }, { imageMobile: f }, { photo: f }] } });
    if (!ailleurs) await effacer(f);
  }
}

function refresh(id?: string) {
  revalidatePath("/admin/regie");
  if (id) revalidatePath(`/admin/regie/${id}`);
  revalidatePath("/", "layout");
}

export async function createBannerAction(_prev: RegieState, formData: FormData): Promise<RegieState> {
  const user = await requireRegie();
  if (!user) return REFUS;
  const parsed = fields.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return issue(parsed.error);
  const built = await buildData(parsed.data, formData, undefined);
  if (!built.ok) return built.state;
  const data = built.data;
  const created = await db.banner.create({ data: { ...data, createdById: user.id }, select: { id: true } });
  await db.auditLog.create({ data: { userId: user.id, action: "banner.create", entity: "Banner", entityId: created.id, meta: { title: data.title, slot: data.slot, status: data.status } } });
  refresh(created.id);
  return { ok: true, id: created.id, message: data.status !== "PUBLISHED" ? "Campagne enregistrée." : (data.startsAt as Date) > new Date() ? "Campagne programmée : elle démarrera à la date de début." : "Campagne créée et en diffusion." };
}

export async function updateBannerAction(_prev: RegieState, formData: FormData): Promise<RegieState> {
  const user = await requireRegie();
  if (!user) return REFUS;
  const id = String(formData.get("id") ?? "");
  const existing = await db.banner.findUnique({ where: { id }, select: { id: true, status: true, image: true, imageMobile: true, photo: true } });
  if (!existing) return { error: "Campagne introuvable." };
  const parsed = fields.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return issue(parsed.error);
  const built = await buildData(parsed.data, formData, id);
  if (!built.ok) return built.state;
  const data = built.data;
  await db.banner.update({ where: { id }, data });
  await effacerAnciens(existing, { image: data.image ?? null, imageMobile: data.imageMobile ?? null, photo: data.photo ?? null });
  await db.auditLog.create({ data: { userId: user.id, action: "banner.update", entity: "Banner", entityId: id, meta: { title: data.title, status: data.status, ...(data.status !== existing.status && { from: existing.status }) } } });
  refresh(id);
  return { ok: true, id, message: "Modifications enregistrées." };
}

const statusSchema = z.object({ id: z.string().min(1), status: z.enum(["PUBLISHED", "ARCHIVED", "REJECTED", "DRAFT"]) });

export async function setBannerStatusAction(_prev: RegieState, formData: FormData): Promise<RegieState> {
  const user = await requireRegie();
  if (!user) return REFUS;
  const parsed = statusSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Données invalides." };
  const b = await db.banner.findUnique({ where: { id: parsed.data.id }, select: { status: true, title: true, startsAt: true, endsAt: true } });
  if (!b) return { error: "Campagne introuvable." };
  if (parsed.data.status === "PUBLISHED" && b.endsAt && b.endsAt < new Date()) return { error: "Sa date de fin est passée : ouvrez la campagne et changez-la d'abord." };
  await db.banner.update({ where: { id: parsed.data.id }, data: { status: parsed.data.status } });
  await db.auditLog.create({ data: { userId: user.id, action: "banner.status", entity: "Banner", entityId: parsed.data.id, meta: { title: b.title, from: b.status, to: parsed.data.status } } });
  refresh(parsed.data.id);
  const LIB: Record<string, string> = { PUBLISHED: b.startsAt > new Date() ? "Campagne programmée." : "Campagne en diffusion.", ARCHIVED: "Campagne archivée.", REJECTED: "Campagne refusée.", DRAFT: "Campagne repassée en brouillon." };
  return { ok: true, message: LIB[parsed.data.status] };
}
