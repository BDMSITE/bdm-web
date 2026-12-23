import { db } from "@/lib/db";
import { geocode } from "@/lib/geocode";

/* Position sur la carte des membres et des contenus qui ont un lieu mais pas de coordonnées :
   inscription, compte importé, ou service de cartographie indisponible au moment de
   l'enregistrement. Seuls la ville et le pays sont envoyés, une demande par lieu et par
   seconde au plus (règle d'OpenStreetMap). */

/** Juste après l'inscription : un seul membre. */
export async function placerMembre(userId: string) {
  const p = await db.profile.findUnique({ where: { userId }, select: { id: true, city: true, country: true, lat: true } });
  if (!p || p.lat !== null || (!p.city && !p.country)) return;
  const geo = await geocode(p.city, p.country);
  if (geo) await db.profile.update({ where: { id: p.id }, data: geo });
}

/** Rattrapage du matin : au plus `max` lieux distincts, tirés au sort pour qu'un nom de ville
    introuvable ne bloque pas les autres. Renvoie le nombre de lieux placés. */
export async function completerPositions(max = 30): Promise<number> {
  const sansPosition = { lat: null, OR: [{ city: { not: null } }, { country: { not: null } }] };
  const [profils, contenus] = await Promise.all([
    db.profile.groupBy({ by: ["city", "country"], where: { ...sansPosition, user: { status: "ACTIVE" } } }),
    db.content.groupBy({ by: ["city", "country"], where: { lat: null, city: { not: null }, status: "PUBLISHED" } }),
  ]);
  const lieux = [...new Map([...profils, ...contenus].filter((l) => l.city || l.country).map((l) => [`${l.city}|${l.country}`, l])).values()];
  const choisis = lieux.map((l) => ({ l, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, max).map((x) => x.l);
  const fin = Date.now() + 90_000;
  let places = 0;
  for (const [i, { city, country }] of choisis.entries()) {
    if (Date.now() > fin) break;
    if (i) await new Promise((r) => setTimeout(r, 1100));
    const geo = await geocode(city, country);
    if (!geo) continue;
    await db.profile.updateMany({ where: { city, country, lat: null, user: { status: "ACTIVE" } }, data: geo });
    if (city) await db.content.updateMany({ where: { city, country, lat: null, status: "PUBLISHED" }, data: geo });
    places++;
  }
  return places;
}
