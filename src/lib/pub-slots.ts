import type { BannerSlot } from "@prisma/client";

/* Catalogue des emplacements publicitaires (sans dépendance serveur : importable
   par les composants client et les pages publiques). */

export type SlotSpec = {
  code: BannerSlot;
  label: string;
  desktop: { w: number; h: number };
  mobile: { w: number; h: number };
  where: string;
};

export const SLOTS: SlotSpec[] = [
  { code: "TOP", label: "Panneau haut de rubrique", desktop: { w: 970, h: 250 }, mobile: { w: 360, h: 200 }, where: "Sous l'en-tête des pages de rubrique (emploi, agenda, adresses, magazine…)." },
  { code: "SIDE", label: "Panneau latéral", desktop: { w: 300, h: 600 }, mobile: { w: 300, h: 600 }, where: "Colonne de droite de toutes les rubriques, fiches et annuaires ; en fin de page sur mobile." },
  { code: "MID", label: "Panneau milieu d'accueil", desktop: { w: 970, h: 250 }, mobile: { w: 360, h: 200 }, where: "Page d'accueil, entre le magazine et la carte." },
  { code: "BOTTOM", label: "Panneau bas de page", desktop: { w: 970, h: 250 }, mobile: { w: 360, h: 200 }, where: "Au-dessus du pied de page, sur toutes les pages sauf l'accueil (bureau)." },
  { code: "VOYAGE", label: "Étape du voyage (accueil)", desktop: { w: 1600, h: 1000 }, mobile: { w: 800, h: 640 }, where: "Grande section animée de l'accueil, « Préparez votre voyage au pays » : une étape par partenaire, toutes visibles à tour de rôle." },
];

export const SLOT_BY_CODE = Object.fromEntries(SLOTS.map((s) => [s.code, s])) as Record<BannerSlot, SlotSpec>;

/* Rubriques qu'une campagne peut viser, selon l'emplacement. Le panneau d'accueil n'existe que sur
   l'accueil et le bas de page est le même partout : rien à choisir pour eux. */
const RUBRIQUES_LISTES = [
  { code: "emploi", label: "Emploi & stages" },
  { code: "agenda", label: "Agenda" },
  { code: "magazine", label: "Magazine" },
  { code: "adresses", label: "Bonnes adresses" },
  { code: "bons-plans", label: "Bons plans" },
  { code: "annonces", label: "Petites annonces" },
  { code: "pratique/chercher-trouver", label: "Entraide" },
];
export const RUBRIQUES_PUB: Record<BannerSlot, { code: string; label: string }[]> = {
  TOP: RUBRIQUES_LISTES,
  SIDE: [
    ...RUBRIQUES_LISTES,
    { code: "communaute", label: "Communauté & annuaires" },
    { code: "memoire", label: "Mémoire" },
    { code: "pratique", label: "Vie pratique" },
    { code: "retour-au-pays", label: "Retour au pays" },
    { code: "recherche", label: "Recherche" },
    { code: "publier", label: "Publier" },
    { code: "mot", label: "Pages mots-clés" },
    { code: "en", label: "Pages en anglais" },
  ],
  MID: [],
  BOTTOM: [],
  VOYAGE: [],
};

export const clickHref = (id: string) => `/api/pub/clic/${id}`;
