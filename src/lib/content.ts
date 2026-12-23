import { pasTermine } from "@/lib/temps";
import { enLigne } from "@/lib/en-ligne";
import type { ContentType, Prisma, AccountType, HelpKind } from "@prisma/client";
import { contentHref, SECTION } from "@/lib/routes";
import { flag } from "@/lib/settings";
import { db } from "./db";
import { idsContenus, idsProfils } from "@/lib/sans-accent";

/* Accès aux contenus publiés et aux profils actifs. Toutes les pages publiques
   passent par ici : jamais de donnée inventée, un état vide quand il n'y a rien. */

export const CONTENT_INCLUDE = {
  job: true,
  event: true,
  classified: true,
  place: true,
  deal: true,
  help: true,
  keywords: { include: { keyword: true } },
  ownerProfile: { select: { displayName: true, slug: true, visibility: true, user: { select: { id: true, accountType: true, status: true } } } },
} satisfies Prisma.ContentInclude;

export type ContentFull = Prisma.ContentGetPayload<{ include: typeof CONTENT_INCLUDE }>;

export type ListParams = {
  types: ContentType[];
  q?: string;
  country?: string;
  city?: string;
  keyword?: string;
  category?: string;
  contractType?: string;
  helpKind?: HelpKind;
  upcoming?: boolean;
  featured?: boolean;
  take?: number;
  skip?: number;
};

const clean = (s?: string) => (s ?? "").trim().slice(0, 100) || undefined;

export async function contentWhere(p: ListParams): Promise<Prisma.ContentWhereInput> {
  const q = clean(p.q);
  const country = clean(p.country);
  const city = clean(p.city);
  const keyword = clean(p.keyword);
  const category = clean(p.category);
  const contractType = clean(p.contractType);
  const base = enLigne();
  /* Dans une liste mélangée, un événement passé n'a plus sa place. */
  const ligne = p.types.length > 1 && p.types.includes("EVENT") ? { ...base, AND: [...base.AND, { OR: [{ type: { not: "EVENT" as const } }, { event: pasTermine() }] }] } : base;
  return {
    type: { in: p.types },
    ...ligne,
    ...(q && { id: { in: await idsContenus(q) } }),
    ...(country && { country }),
    ...(city && { city }),
    ...(keyword && { keywords: { some: { keyword: { slug: keyword } } } }),
    ...(category && { AND: [...ligne.AND, { OR: [{ place: { category } }, { classified: { category } }, { event: { category } }, { help: { category } }] }] }),
    ...(contractType && { job: { contractType } }),
    ...(p.helpKind && { help: { kind: p.helpKind } }),
    ...(p.upcoming && { event: pasTermine() }),
    ...(p.featured && { featured: true }),
  };
}

export async function listContents(p: ListParams) {
  const where = await contentWhere(p);
  const isEvent = p.types.every((t) => t === "EVENT");
  const [items, total] = await Promise.all([
    db.content.findMany({
      where,
      include: CONTENT_INCLUDE,
      orderBy: isEvent ? { event: { startsAt: "asc" } } : [{ featured: "desc" }, { publishedAt: "desc" }],
      take: p.take ?? 24,
      skip: p.skip ?? 0,
    }),
    db.content.count({ where }),
  ]);
  return { items, total };
}

export async function getContent(slug: string) {
  return db.content.findFirst({ where: { slug, ...enLigne() }, include: CONTENT_INCLUDE });
}

export async function relatedContents(item: ContentFull, take = 3) {
  return db.content.findMany({
    where: {
      id: { not: item.id },
      ...enLigne(),
      NOT: { type: "EVENT", event: { NOT: pasTermine() } },
      OR: [
        { type: item.type },
        { keywords: { some: { keywordId: { in: item.keywords.map((k) => k.keywordId) } } } },
      ],
    },
    include: CONTENT_INCLUDE,
    orderBy: { publishedAt: "desc" },
    take,
  });
}

export async function listCountries(types: ContentType[]) {
  const rows = await db.content.findMany({
    where: { type: { in: types }, ...enLigne(), country: { not: null } },
    distinct: ["country"],
    select: { country: true },
    orderBy: { country: "asc" },
  });
  return rows.map((r) => r.country!).filter(Boolean);
}

export async function listCategories(type: ContentType) {
  const content = { type, ...enLigne() };
  const sel = { distinct: ["category" as const], select: { category: true } };
  const rows =
    type === "PLACE" || type === "MEMORY_PLACE" ? await db.placeDetails.findMany({ where: { content }, ...sel })
    : type === "CLASSIFIED" ? await db.classifiedDetails.findMany({ where: { content }, ...sel })
    : type === "EVENT" ? await db.eventDetails.findMany({ where: { content }, ...sel })
    : type === "HELP_REQUEST" ? await db.helpDetails.findMany({ where: { content }, ...sel })
    : [];
  return rows.map((r) => r.category).filter((c): c is string => Boolean(c)).sort((a, b) => a.localeCompare(b, "fr"));
}

export async function listContractTypes() {
  const rows = await db.jobDetails.findMany({
    where: { content: enLigne() },
    distinct: ["contractType"],
    select: { contractType: true },
  });
  return rows.map((r) => r.contractType).sort();
}

/* Profils publics (annuaire, entreprises, associations, artistes) */
export const PROFILE_INCLUDE = {
  user: { select: { accountType: true, createdAt: true } },
  keywords: { include: { keyword: true } },
  company: true,
  association: true,
  artist: true,
  _count: { select: { recommendations: { where: { status: "PUBLISHED" } } } },
} satisfies Prisma.ProfileInclude;

export type ProfileFull = Prisma.ProfileGetPayload<{ include: typeof PROFILE_INCLUDE }>;

/** Fiche consultable : compte actif, annuaire accepté. */
export const FICHE_VISIBLE = { user: { status: "ACTIVE" }, visibility: { path: ["directory"], equals: true } } satisfies Prisma.ProfileWhereInput;

/** Membres comptés et listés partout (annuaires, recherche, carte, chiffres, plan du site). Quand le
    réglage « Vérifier les entreprises… » est actif, une fiche pro attend l'accord de l'équipe. */
export async function publicProfileWhere(extra: Prisma.ProfileWhereInput = {}): Promise<Prisma.ProfileWhereInput> {
  const verifiee = (await flag("communaute.validation_pro")) ? [{ OR: [{ user: { accountType: "MEMBER" as const } }, { proVerifiedAt: { not: null } }] }] : [];
  return { ...FICHE_VISIBLE, ...extra, AND: verifiee };
}

export async function listProfiles(p: { accountType?: AccountType; q?: string; country?: string; keyword?: string; take?: number; skip?: number }) {
  const q = clean(p.q);
  const where = await publicProfileWhere({
    ...(p.accountType && { user: { status: "ACTIVE", accountType: p.accountType } }),
    ...(q && { id: { in: await idsProfils(q) } }),
    ...(clean(p.country) && { country: clean(p.country) }),
    ...(clean(p.keyword) && { keywords: { some: { keyword: { slug: clean(p.keyword) } } } }),
  });
  const [items, total] = await Promise.all([
    db.profile.findMany({ where, include: PROFILE_INCLUDE, orderBy: { displayName: "asc" }, take: p.take ?? 24, skip: p.skip ?? 0 }),
    db.profile.count({ where }),
  ]);
  return { items, total };
}

/* Chiffres réels du site (jamais de nombre inventé) */
export async function siteCounts() {
  const where = await publicProfileWhere();
  const [members, countries, contents] = await Promise.all([
    db.profile.count({ where }),
    db.profile.findMany({ where: { ...where, country: { not: null } }, distinct: ["country"], select: { country: true } }),
    db.content.groupBy({ by: ["type"], where: enLigne(), _count: { _all: true } }),
  ]);
  return {
    members,
    countries: countries.length,
    byType: Object.fromEntries(contents.map((c) => [c.type, c._count._all])) as Partial<Record<ContentType, number>>,
  };
}

/* Carte : pastilles par ville pour les membres ; pour les contenus, une épingle par lieu, ou une
   pastille chiffrée quand plusieurs contenus partagent le même point (elle ouvre la liste de la ville). */
export type MapPoint = { name: string; n: number; lat: number; lng: number; href: string; pin?: boolean };
export type ThemeCarte = "membres" | "afrodescendants" | "associations" | "adresses" | "evenements" | "offres" | "annonces" | "entraide" | "bonsplans" | "memoire";
export type MapData = Record<ThemeCarte, MapPoint[]>;

const THEME_CONTENU: Partial<Record<ContentType, ThemeCarte>> = {
  PLACE: "adresses", EVENT: "evenements", JOB: "offres", INTERNSHIP: "offres", CLASSIFIED: "annonces", HELP_REQUEST: "entraide", DEAL: "bonsplans", MEMORY_PLACE: "memoire",
};

async function cityBalls(where: Prisma.ProfileWhereInput, href: (city: string, country: string | null) => string): Promise<MapPoint[]> {
  const rows = await db.profile.groupBy({
    by: ["city", "country", "lat", "lng"],
    where: { ...(await publicProfileWhere(where)), lat: { not: null }, lng: { not: null } },
    _count: { _all: true },
  });
  return rows.map((r) => ({ name: r.city ?? r.country ?? "", n: r._count._all, lat: r.lat!, lng: r.lng!, href: href(r.city ?? "", r.country) })).filter((r) => r.name);
}

export async function mapData(): Promise<MapData> {
  const now = new Date();
  const [membres, afrodescendants, associations, contenus] = await Promise.all([
    cityBalls({}, (city) => `/communaute/membres?q=${encodeURIComponent(city)}`),
    cityBalls({ keywords: { some: { keyword: { slug: "afrodescendants" } } } }, (city) => `/communaute/membres?q=${encodeURIComponent(city)}`),
    cityBalls({ user: { status: "ACTIVE", accountType: "ASSOCIATION" } }, (city) => `/communaute/associations?q=${encodeURIComponent(city)}`),
    db.content.findMany({
      where: { ...enLigne(now), type: { in: Object.keys(THEME_CONTENU) as ContentType[] }, lat: { not: null }, lng: { not: null }, OR: [{ type: { not: "EVENT" } }, { event: pasTermine(now) }] },
      select: { title: true, slug: true, type: true, city: true, country: true, lat: true, lng: true },
      orderBy: { publishedAt: "desc" },
      take: 1500,
    }),
  ]);
  const data: MapData = { membres, afrodescendants, associations, adresses: [], evenements: [], offres: [], annonces: [], entraide: [], bonsplans: [], memoire: [] };
  const points = new Map<string, MapPoint>();
  for (const c of contenus) {
    const theme = THEME_CONTENU[c.type]!;
    const cle = `${theme}|${c.lat!.toFixed(3)}|${c.lng!.toFixed(3)}`;
    const deja = points.get(cle);
    if (deja) {
      const ville = c.city ?? c.country ?? "";
      Object.assign(deja, { n: deja.n + 1, name: ville, pin: false, href: `${SECTION[c.type]}${ville ? `?q=${encodeURIComponent(ville)}` : ""}` });
      continue;
    }
    const point: MapPoint = { name: c.title, n: 1, lat: c.lat!, lng: c.lng!, href: contentHref(c.type, c.slug), pin: true };
    points.set(cle, point);
    data[theme].push(point);
  }
  return data;
}
