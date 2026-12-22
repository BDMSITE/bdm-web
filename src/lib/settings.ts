import { cache } from "react";
import { db } from "./db";

/* Réglages modifiables dans Paramètres. Chaque clé a un libellé, un type et
   un repli (variable d'environnement). Lus une fois par rendu (cache React). */

export const SOCIAL_NETWORKS = [
  { key: "social.facebook", label: "Facebook", env: "NEXT_PUBLIC_SOCIAL_FACEBOOK" },
  { key: "social.linkedin", label: "LinkedIn", env: "NEXT_PUBLIC_SOCIAL_LINKEDIN" },
  { key: "social.instagram", label: "Instagram", env: "NEXT_PUBLIC_SOCIAL_INSTAGRAM" },
  { key: "social.x", label: "X (Twitter)", env: "NEXT_PUBLIC_SOCIAL_X" },
  { key: "social.youtube", label: "YouTube", env: "NEXT_PUBLIC_SOCIAL_YOUTUBE" },
  { key: "social.tiktok", label: "TikTok", env: "NEXT_PUBLIC_SOCIAL_TIKTOK" },
  { key: "social.whatsapp", label: "WhatsApp (lien wa.me)", env: "NEXT_PUBLIC_SOCIAL_WHATSAPP" },
] as const;

/* Réglages chiffrés (quotas). Vide = valeur par défaut. */
export const NUMBER_SETTINGS = [
  { key: "quota.offres", label: "Offres d'emploi et stages gratuites par recruteur", hint: "Offres en ligne ou en attente comptées ensemble. Au-delà, le recruteur doit contacter le HCBE.", default: 3, min: 0, max: 1000 },
  { key: "quota.mails.jour", label: "E-mails envoyés par jour (lettre et alertes)", hint: "Le service d'envoi gratuit s'arrête à 300 par jour. Gardez une marge pour les e-mails de connexion.", default: 250, min: 10, max: 100000 },
  /* Adhésion HCBE (décision du 05/11/2026) : prix en euros, convertis en FCFA à parité fixe pour l'encaissement ;
     équivalents en dollars affichés aux membres des États-Unis et du Canada (à ajuster si le change bouge). */
  { key: "adhesion.prix", label: "Prix annuel (€)", hint: "Converti en FCFA pour les pays qui utilisent le franc CFA (1 € = 655,957 FCFA).", default: 20, min: 1, max: 1000 },
  { key: "adhesion.prix_reduit", label: "Tarif réduit, étudiants et moins de 20 ans (€)", hint: "Déclaration sur l'honneur du membre.", default: 5, min: 0, max: 1000 },
  { key: "adhesion.prix_usd", label: "Prix aux États-Unis ($ US)", hint: "", default: 23, min: 1, max: 2000 },
  { key: "adhesion.prix_usd_reduit", label: "Tarif réduit aux États-Unis ($ US)", hint: "", default: 6, min: 0, max: 2000 },
  { key: "adhesion.prix_cad", label: "Prix au Canada ($ CA)", hint: "", default: 31, min: 1, max: 2000 },
  { key: "adhesion.prix_cad_reduit", label: "Tarif réduit au Canada ($ CA)", hint: "", default: 8, min: 0, max: 2000 },
  { key: "adhesion.prix_verification", label: "Paiement de vérification : montant (€)", hint: "Réservé à l'équipe. Un vrai paiement d'un petit montant pour vérifier que tout marche, depuis Mon adhésion. Les membres ne le voient pas.", default: 1, min: 1, max: 100 },
] as const;

export type SettingKey = (typeof SOCIAL_NETWORKS)[number]["key"] | (typeof NUMBER_SETTINGS)[number]["key"];

/** Valeur chiffrée d'un réglage, avec son défaut. */
export async function numberSetting(key: (typeof NUMBER_SETTINGS)[number]["key"]) {
  const def = NUMBER_SETTINGS.find((n) => n.key === key)!;
  const raw = (await getSettings())[key];
  const n = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(n) ? Math.min(def.max, Math.max(def.min, Math.round(n))) : def.default;
}

export const getSettings = cache(async (): Promise<Record<string, string>> => {
  const rows = await db.siteSetting.findMany().catch(() => []);
  const out: Record<string, string> = {};
  for (const n of SOCIAL_NETWORKS) {
    const envValue = process.env[n.env] ?? "";
    if (/^https?:\/\//.test(envValue)) out[n.key] = envValue;
  }
  for (const r of rows) if (r.value.trim()) out[r.key] = r.value.trim();
  return out;
});

/** Réseaux à afficher : tous, avec leur lien s'il est configuré. */
export async function socialLinks() {
  const settings = await getSettings();
  return SOCIAL_NETWORKS.map((n) => ({ key: n.key.replace("social.", ""), label: n.label, url: settings[n.key] ?? "" }));
}

/* Mode maintenance : « 1 » ferme le site aux visiteurs ; message affiché sur la page d'attente. */
export const MAINTENANCE_KEY = "maintenance";
export const MAINTENANCE_MESSAGE_KEY = "maintenance.message";
export const MAINTENANCE_DEFAULT_MESSAGE = "Nous intervenons sur le site : il revient très bientôt, avec des nouveautés. Merci de votre patience.";

export async function maintenance() {
  const s = await getSettings();
  return { on: s[MAINTENANCE_KEY] === "1", message: s[MAINTENANCE_MESSAGE_KEY] || MAINTENANCE_DEFAULT_MESSAGE };
}

/* Interrupteurs oui / non (Paramètres → Sécurité & validation). */
export const FLAG_SETTINGS = [
  { key: "securite.2fa_equipe", label: "Double sécurité obligatoire pour l'équipe", hint: "Chaque personne de l'équipe devra entrer un code reçu sur son téléphone en plus de son mot de passe. Conseillé." },
  { key: "communaute.validation_pro", label: "Vérifier les entreprises, associations et artistes avant de les afficher", hint: "Leur fiche attend votre accord dans « Modération ». Évite les fausses entreprises dans l'annuaire. Conseillé." },
  { key: "communaute.recommandations_libres", label: "Publier les avis entre membres sans les relire", hint: "Désactivé, chaque avis passe par « Modération ». Activé, il apparaît tout de suite ; un membre peut toujours le signaler." },
  { key: "paiement.live", label: "Encaisser les paiements pour de vrai", hint: "Désactivé, les paiements sont des essais et aucun argent n'est débité. Voyez avec votre développeur avant de changer." },
  { key: "adhesion.proposer", label: "Proposer l'adhésion au HCBE", hint: "Les membres voient la page « Mon adhésion » et peuvent cotiser. Les adhérents ont un badge et les codes des bons plans." },
] as const;
export type FlagKey = (typeof FLAG_SETTINGS)[number]["key"];

export async function flag(key: FlagKey) {
  return (await getSettings())[key] === "1";
}
