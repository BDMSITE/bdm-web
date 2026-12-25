"use server";

import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { signIn } from "@/lib/auth";
import { db } from "@/lib/db";
import { membreEquipe } from "@/lib/equipe";
import { PREPARE_PAR_EQUIPE } from "@/lib/compte-prepare";
import { supprimerCompte } from "@/lib/suppression-compte";
import { effacer } from "@/lib/fichiers";
import { uploadPhoto } from "@/lib/photo";
import { normalizeCity, normalizeCountry } from "@/lib/pays";
import { placerMembre } from "@/lib/positions";
import { compterMails } from "@/lib/quota-mails";
import { slugify } from "@/lib/slug";
import type { AdminActionState } from "@/lib/actions/admin";

/* Comptes gérés par un administrateur : préparer le compte de quelqu'un, lui envoyer son lien
   de validation, donner un titre officiel, supprimer un compte (lib/compte-prepare.ts). */

const ADMIN = new Set(["ADMIN"]);
const REFUS = { error: "Seul un administrateur peut faire cette action." } as const;

const tracer = (userId: string, action: string, entityId: string, meta?: Prisma.InputJsonValue) =>
  db.auditLog.create({ data: { userId, action, entity: "User", entityId, meta } });

function rafraichir(id: string, slug?: string | null) {
  revalidatePath("/admin/communaute");
  revalidatePath(`/admin/communaute/${id}`);
  revalidatePath("/communaute", "layout");
  if (slug) revalidatePath(`/communaute/membres/${slug}`);
}

const titreOfficiel = z.string().trim().max(60, "Titre officiel limité à 60 caractères");

const ficheSchema = z.object({
  nom: z.string().trim().min(2, "Indiquez le nom complet").max(80, "Nom limité à 80 caractères"),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email("Adresse e-mail invalide")),
  headline: z.string().trim().max(120, "Fonction limitée à 120 caractères"),
  officialTitle: titreOfficiel,
  country: z.string().trim().max(80),
  city: z.string().trim().max(80),
  bio: z.string().trim().max(1500, "Présentation limitée à 1 500 caractères"),
  website: z.union([z.literal(""), z.url("Adresse du site invalide (commencez par https://)")]),
});

/** Crée la fiche, ou la corrige tant que la personne ne l'a pas activée. Aucun e-mail ne part ici. */
export async function savePreparedAccountAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const admin = await membreEquipe(ADMIN);
  if (!admin) return REFUS;
  const parsed = ficheSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const id = String(formData.get("id") ?? "");

  const actuel = id ? await db.user.findUnique({ where: { id }, select: { status: true, importedFrom: true, email: true, profile: { select: { id: true, slug: true, photo: true, city: true, country: true } } } }) : null;
  if (id && !actuel?.profile) return { error: "Compte introuvable." };
  if (actuel && (actuel.status !== "PENDING_EMAIL" || actuel.importedFrom !== PREPARE_PAR_EQUIPE)) return { error: "Cette personne a déjà activé son compte : elle seule peut modifier sa fiche." };

  const autre = await db.user.findUnique({ where: { email: d.email }, select: { id: true } });
  if (autre && autre.id !== id) return { error: "Un compte existe déjà avec cette adresse e-mail. Cherchez-le dans « Tous les membres »." };

  const base = slugify(d.nom) || "membre";
  let photo: string | null;
  try { photo = await uploadPhoto(base, formData.get("photo")); } catch (e) { return { error: e instanceof Error ? e.message : "Photo impossible à enregistrer." }; }
  if (!photo && formData.get("removePhoto") !== "on") photo = actuel?.profile?.photo ?? null;

  const city = normalizeCity(d.city) || null;
  const country = normalizeCountry(d.country) || null;
  const fiche = { displayName: d.nom, headline: d.headline || null, officialTitle: d.officialTitle || null, city, country, bio: d.bio || null, website: d.website || null, photo };

  let cible = id;
  if (actuel?.profile) {
    const deplace = actuel.profile.city !== city || actuel.profile.country !== country;
    /* Adresse corrigée : les liens partis à l'ancienne ne doivent plus rien ouvrir. */
    if (actuel.email !== d.email) await db.verificationToken.deleteMany({ where: { identifier: actuel.email } });
    await db.user.update({ where: { id }, data: { email: d.email, name: d.nom, ...(actuel.email !== d.email && { invitedAt: null }), profile: { update: { ...fiche, ...(deplace && { lat: null, lng: null }) } } } });
    if (actuel.profile.photo !== photo) await effacer(actuel.profile.photo);
  } else {
    const pris = new Set((await db.profile.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((p) => p.slug));
    let slug = base;
    for (let n = 2; pris.has(slug); n++) slug = `${base}-${n}`;
    const cree = await db.user.create({ select: { id: true }, data: { email: d.email, name: d.nom, status: "PENDING_EMAIL", importedFrom: PREPARE_PAR_EQUIPE, profile: { create: { ...fiche, slug } } } });
    cible = cree.id;
  }
  await tracer(admin.id, id ? "user.update" : "user.create", cible, { name: d.nom, email: d.email });
  after(() => placerMembre(cible).catch((e) => console.error("[carte] position du membre", e)));
  rafraichir(cible);
  if (!id) redirect(`/admin/communaute/${cible}?cree=1`);
  return { ok: true, message: "Fiche enregistrée." };
}

/** Envoie (ou renvoie) le lien personnel : il ouvre la fiche à relire et à valider. */
export async function sendPreparedLinkAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const admin = await membreEquipe(ADMIN);
  if (!admin) return REFUS;
  const u = await db.user.findUnique({ where: { id: String(formData.get("id") ?? "") }, select: { id: true, email: true, status: true, importedFrom: true } });
  if (!u || u.importedFrom !== PREPARE_PAR_EQUIPE) return { error: "Compte introuvable." };
  if (u.status !== "PENDING_EMAIL") return { error: "Cette personne a déjà activé son compte." };
  let arrivee: string;
  try {
    arrivee = String(await signIn("resend", { email: u.email, redirect: false, redirectTo: "/compte/profil" }));
  } catch (e) {
    if (!(e instanceof AuthError)) throw e;
    return { error: "L'e-mail n'est pas parti. Réessayez dans quelques minutes." };
  }
  if (/[?&]erreur=trop/.test(arrivee)) return { error: "Trop de liens envoyés à cette adresse : réessayez dans une heure." };
  if (/[?&]erreur=/.test(arrivee)) return { error: "L'e-mail n'est pas parti. Vérifiez l'adresse, puis réessayez." };
  await db.user.update({ where: { id: u.id }, data: { invitedAt: new Date() } });
  await compterMails(1);
  await tracer(admin.id, "user.invite", u.id, { email: u.email });
  rafraichir(u.id);
  return { ok: true, message: `Lien envoyé à ${u.email}. Il est valable 24 heures.` };
}

export async function setOfficialTitleAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const admin = await membreEquipe(ADMIN);
  if (!admin) return REFUS;
  const parsed = titreOfficiel.safeParse(formData.get("officialTitle") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = await db.profile.findUnique({ where: { userId: String(formData.get("id") ?? "") }, select: { id: true, slug: true, userId: true, displayName: true, officialTitle: true, user: { select: { status: true } } } });
  if (!p || p.user.status === "DELETED") return { error: "Compte introuvable." };
  const titre = parsed.data || null;
  await db.profile.update({ where: { id: p.id }, data: { officialTitle: titre } });
  await tracer(admin.id, "user.official", p.userId, { name: p.displayName, from: p.officialTitle, to: titre });
  rafraichir(p.userId, p.slug);
  return { ok: true, message: titre ? "Titre officiel enregistré : il s'affiche sur la fiche." : "Titre officiel retiré." };
}

export async function deleteUserAction(_prev: AdminActionState, formData: FormData): Promise<AdminActionState> {
  const admin = await membreEquipe(ADMIN);
  if (!admin) return REFUS;
  if (String(formData.get("confirm") ?? "").trim() !== "SUPPRIMER") return { error: "Tapez SUPPRIMER en majuscules pour confirmer." };
  const u = await db.user.findUnique({ where: { id: String(formData.get("id") ?? "") }, select: { id: true, email: true, role: true, status: true, profile: { select: { slug: true, displayName: true } } } });
  if (!u || u.status === "DELETED") return { error: "Compte introuvable." };
  if (u.id === admin.id) return { error: "Pour supprimer votre propre compte, passez par Mon espace → Mes données." };
  if (u.role !== "USER") return { error: "Cette personne fait partie de l'équipe : retirez-la d'abord dans Réglages → L'équipe." };
  await supprimerCompte(u.id, u.email);
  await db.verificationToken.deleteMany({ where: { identifier: u.email } });
  /* Pas d'adresse dans l'historique : la personne a demandé à disparaître. */
  await tracer(admin.id, "user.delete", u.id, { name: u.profile?.displayName ?? "" });
  rafraichir(u.id, u.profile?.slug);
  redirect("/admin/communaute?supprime=1");
}
