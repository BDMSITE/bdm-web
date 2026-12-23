import { Prisma } from "@prisma/client";
import { db } from "./db";

/* Recherche sans tenir compte des accents ni des majuscules (« memoire » trouve
   « Mémoire »). Prisma ne sait pas le faire et l'extension « unaccent » demanderait un
   changement de la base : on normalise les deux côtés avec translate(), présent partout,
   puis les pages filtrent sur les identifiants trouvés. */

const AVEC = "àáâãäåçèéêëìíîïñòóôõöùúûüýÿ";
const SANS = "aaaaaaceeeeiiiinooooouuuuyy";

const nu = (sql: Prisma.Sql) => Prisma.sql`translate(lower(${sql}), ${AVEC}, ${SANS})`;

/** Motif LIKE : sans accents, caractères spéciaux neutralisés. */
export function motif(q: string) {
  const simple = q.trim().slice(0, 100).normalize("NFC").toLowerCase()
    .replace(/./gu, (c) => { const i = AVEC.indexOf(c); return i < 0 ? c : SANS[i]; });
  return `%${simple.replace(/[\\%_]/g, "\\$&")}%`;
}

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

/** Contenus dont le titre, le chapô, l'auteur, le lieu ou un mot-clé contient la recherche (`texte` : corps compris).
    Seuls ceux en ligne, sauf `tous` (back-office). */
export async function idsContenus(q: string, { texte = false, tous = false } = {}) {
  const m = motif(q);
  const champs = texte
    ? Prisma.sql`concat_ws(' | ', c.title, c.excerpt, c.city, c.country, o."displayName", c.body)`
    : Prisma.sql`concat_ws(' | ', c.title, c.excerpt, c.city, o."displayName")`;
  return ids(await db.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM "Content" c LEFT JOIN "Profile" o ON o.id = c."ownerProfileId"
    WHERE (${tous} OR c.status = 'PUBLISHED') AND (${nu(champs)} LIKE ${m}
      OR EXISTS (SELECT 1 FROM "ContentKeyword" ck JOIN "Keyword" k ON k.id = ck."keywordId" WHERE ck."contentId" = c.id AND ${nu(Prisma.sql`k.name`)} LIKE ${m}))`);
}

/** Fiches dont le nom, la fonction, l'activité, la présentation, le lieu ou un mot-clé contient la recherche. */
export async function idsProfils(q: string) {
  const m = motif(q);
  return ids(await db.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM "Profile" p
      LEFT JOIN "CompanyDetails" e ON e."profileId" = p.id
      LEFT JOIN "AssociationDetails" a ON a."profileId" = p.id
      LEFT JOIN "ArtistDetails" r ON r."profileId" = p.id
    WHERE ${nu(Prisma.sql`concat_ws(' | ', p."displayName", p.headline, p.bio, p.city, p.country, e.sector, a.purpose, r.discipline)`)} LIKE ${m}
      OR EXISTS (SELECT 1 FROM "ProfileKeyword" pk JOIN "Keyword" k ON k.id = pk."keywordId" WHERE pk."profileId" = p.id AND ${nu(Prisma.sql`k.name`)} LIKE ${m})`);
}

/** Personnalités (nom ou biographie). */
export async function idsPersonnalites(q: string) {
  return ids(await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM "Celebrity" WHERE ${nu(Prisma.sql`concat_ws(' | ', name, bio)`)} LIKE ${motif(q)}`);
}

/** Comptes, pour le back-office (nom, e-mail, nom affiché, ville). */
export async function idsComptes(q: string) {
  return ids(await db.$queryRaw<{ id: string }[]>`
    SELECT u.id FROM "User" u LEFT JOIN "Profile" p ON p."userId" = u.id
    WHERE ${nu(Prisma.sql`concat_ws(' | ', u.email, u.name, p."displayName", p.city)`)} LIKE ${motif(q)}`);
}
