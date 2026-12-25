import { getSettings } from "./settings";

/* Ordre voulu : « Les gens » en quatrième, pour que le grand titre ne passe jamais sur le visage.
   Les cinq photos du haut de l'accueil (components/site/volets-accueil.tsx). Titres et liens sont
   fixes ; l'équipe change les photos dans Admin → Diffuser → Photos de l'accueil. Une photo changée
   est gardée dans SiteSetting ; sans réglage, la photo d'origine (public/images/accueil) sert. */

export const VOLETS_KEY = "accueil.photos";
export const CLES_VOLETS = ["table", "fete", "lieux", "gens", "rentrer"] as const;
export type CleVolet = (typeof CLES_VOLETS)[number];

export type PhotoVolet = { image: string; credit: string; source: string };
type Base = PhotoVolet & { titre: string; texte: string; action: string; href: string; cadrage?: string };
export type Volet = Base & { cle: CleVolet; changee: boolean };

const BASE: Record<CleVolet, Base> = {
  table: {
    titre: "La table", texte: "Les restaurants, les boutiques et les saveurs béninoises près de chez vous.", action: "Trouver une adresse", href: "/adresses",
    image: "/images/accueil/table.jpg", credit: "Saliousoft, CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Arts_culinaire_du_B%C3%A9nin_-_Les_plats_de_la_cuisine_b%C3%A9ninoise_21.jpg", cadrage: "50% 45%",
  },
  fete: {
    titre: "La fête", texte: "Fêtes, concerts et retrouvailles, au pays et là où vous vivez.", action: "Voir l'agenda", href: "/agenda",
    image: "/images/accueil/fete.jpg", credit: "Bernadomariano, CC0", source: "https://commons.wikimedia.org/wiki/File:Zangb%C3%A9to,_soci%C3%A9t%C3%A9_de_masques_des_peuples_du_sud_du_B%C3%A9nin_02.jpg", cadrage: "52% 40%",
  },
  lieux: {
    titre: "Les lieux", texte: "Ganvié, Ouidah, Abomey : à revoir, ou à montrer aux enfants.", action: "Y aller", href: "/memoire",
    image: "/images/accueil/lieux.jpg", credit: "Manu25, CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Ganvie2.jpg", cadrage: "45% 50%",
  },
  gens: {
    titre: "Les gens", texte: "Des Béninois vivent peut-être dans votre ville.", action: "Les retrouver", href: "/communaute/membres",
    image: "/images/accueil/gens.jpg", credit: "FiossifrejusduBénin, CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Les_femmes_et_le_bien_%C3%AAtre_de_la_gastronomie._08.jpg", cadrage: "47% 25%",
  },
  rentrer: {
    titre: "Rentrer", texte: "Pour les fêtes, pour un projet ou pour toujours.", action: "Préparer mon retour", href: "/retour-au-pays",
    image: "/images/accueil/rentrer.jpg", credit: "Joseph Hervé Ahissou Gbetongninougbo, CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Ageless_Equity.jpg", cadrage: "50% 30%",
  },
};

export async function photosChoisies(): Promise<Partial<Record<CleVolet, PhotoVolet>>> {
  const brut = (await getSettings())[VOLETS_KEY];
  if (!brut) return {};
  try {
    const lu = JSON.parse(brut) as Partial<Record<CleVolet, PhotoVolet>>;
    return Object.fromEntries(CLES_VOLETS.filter((c) => lu[c]?.image).map((c) => [c, lu[c]]));
  } catch {
    return {};
  }
}

/** `textes` : phrases tirées du contenu réel, à la place de la phrase d'origine. */
export async function volets(textes: Partial<Record<CleVolet, string>> = {}): Promise<Volet[]> {
  const choisies = await photosChoisies();
  return CLES_VOLETS.map((cle) => ({
    cle,
    ...BASE[cle],
    ...(choisies[cle] ? { ...choisies[cle], cadrage: undefined } : {}),
    ...(textes[cle] ? { texte: textes[cle] } : {}),
    changee: Boolean(choisies[cle]),
  }));
}
