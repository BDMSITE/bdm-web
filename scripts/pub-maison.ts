/* Campagnes « maison » : les sites partenaires, sur les 4 emplacements, en
   modèle carte (logo + accroche + couleur). Relançable : met à jour sans
   dupliquer (clé = titre). Usage : pnpm pub:maison  (DATABASE_URL=… pour Neon) */
import { PrismaClient, type BannerSlot } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });

/* Une seule idée pour toutes : elles répondent à la question de l'accueil, « Qu'est-ce qui vous manque du pays ? ».
   Le mot entre étoiles s'affiche en jaune manuscrit. */
const SITES = [
  { key: "wanilo", advertiser: "Wanilo Studio", link: "https://www.wanilo.studio/", headline: "Il ne *manque* que votre voix", tagline: "Podcast, vidéo, photo : à Cotonou, le plateau, les décors et l'équipe technique sont prêts.", cta: "Réserver le studio", alt: "Wanilo Studio, studio podcast, vidéo et photo à Cotonou", bg: "#15080f", fg: "#ffffff" },
  { key: "petit-train", advertiser: "Le Petit Train de Cotonou", link: "https://www.petit-train-cotonou.com", headline: "Cotonou vous *manque* ? Montez !", tagline: "30 minutes ou 1 heure de balade commentée : monuments, bord de mer, sourires. En famille ou entre amis.", cta: "Embarquer", alt: "Le Petit Train de Cotonou, balade commentée dans la ville", bg: "#8f0f1c", fg: "#ffffff" },
  { key: "dahomey-discovery", advertiser: "Dahomey Discovery", link: "https://dahomeydiscovery.com/", headline: "La terre rouge vous *manque* ?", tagline: "Circuits sur mesure, hébergements de charme, transferts : le Bénin de l'intérieur, à votre rythme.", cta: "Composer mon voyage", alt: "Dahomey Discovery, voyages et circuits au Bénin", bg: "#2b1a0e", fg: "#ffffff" },
  { key: "edv", advertiser: "Les Entreprises du Voyage", link: "https://edv.travel/", headline: "Il ne *manque* que le billet", tagline: "Trouvez votre agence dans l'annuaire du réseau des agences de voyages françaises.", cta: "Trouver une agence", alt: "Les Entreprises du Voyage, réseau des agences de voyages françaises", bg: "#083868", fg: "#ffffff", sansPhoto: true },
  { key: "bonne-arrivee", advertiser: "Bonne Arrivée", link: "https://www.bonnearrivee.bj", headline: "Le pays vous *manque* ? Bonne arrivée !", tagline: "Plages, palais royaux, Ganvié, festivals : tout pour préparer votre séjour au Bénin.", cta: "Préparer mon séjour", alt: "Bonne Arrivée, préparer son séjour au Bénin", bg: "#0b3d2e", fg: "#ffffff" },
  { key: "tip-top", advertiser: "Tip Top Media", link: "https://tip-top-media.com/", headline: "Il *manque* des images à votre projet ?", tagline: "Vidéo, drone, podcast, site web : Tip Top Media, studio créatif à Cotonou.", cta: "Voir les services", alt: "Tip Top Media, studio créatif à Cotonou", bg: "#7c2f1c", fg: "#ffffff" },
  { key: "kadans", advertiser: "Kadans.ai", link: "https://kadans-ai.com/", headline: "Le temps *manque* pour vos réseaux ?", tagline: "Kadans.ai prépare vos publications du mois. Vous validez, il publie à l'heure.", cta: "Essai gratuit", alt: "Kadans.ai, vos réseaux sociaux préparés et validés par vous", bg: "#16363a", fg: "#ffffff" },
];
/* Le voyage de l'accueil, « Le pays vous attend » : une étape par partenaire, dans l'ordre de la route.
   Créées une seule fois : ensuite, l'équipe les change dans la régie et ce script n'y touche plus. */
const ETAPES = [
  { key: "edv", place: "Le billet", photo: "billet", headline: "Cotonou est au bout du vol", tagline: "Trouvez votre agence dans l'annuaire des Entreprises du Voyage.", photoCredit: "Harry Knight, CC0", photoSource: "https://commons.wikimedia.org/wiki/File:In_flight_above_scattered_clouds_(Unsplash).jpg" },
  { key: "petit-train", place: "Cotonou", photo: "cotonou", headline: "Faites le tour de la ville en petit train", tagline: "Monuments, bord de mer, sourires : 30 minutes ou 1 heure de balade commentée." },
  { key: "dahomey-discovery", place: "Abomey", photo: "abomey", headline: "Marchez dans la cour des rois", tagline: "Dahomey Discovery compose votre circuit sur mesure, transferts compris." },
  { key: "bonne-arrivee", place: "Grand-Popo", photo: "grand-popo", headline: "Posez-vous face à l'océan", tagline: "Plages, villages, festivals : Bonne Arrivée vous aide à préparer la suite.", photoCredit: "Sampo Kiviniemi, CC BY-SA 4.0", photoSource: "https://commons.wikimedia.org/wiki/File:Coast_of_Benin_in_Grand-Popo.jpg" },
  { key: "wanilo", place: "Au micro", photo: "studio", headline: "Racontez votre retour au pays", tagline: "Un podcast avec les parents, un portrait de famille : le studio Wanilo est prêt." },
  { key: "tip-top", place: "Le film", photo: "film", headline: "Gardez le Bénin vu du ciel", tagline: "Vidéo, drone, photo : Tip Top Media en fait un film à partager." },
];
const SLOTS: BannerSlot[] = ["TOP", "SIDE", "MID", "BOTTOM"];

async function main() {
  let created = 0, updated = 0;
  for (const s of SITES) for (const slot of SLOTS) {
    const title = `Maison — ${s.advertiser} — ${slot}`;
    const data = { advertiser: s.advertiser, slot, kind: "CARD" as const, image: `/pub/${s.key}-logo.png`, photo: (s as { sansPhoto?: boolean }).sansPhoto ? null : `/pub/photos/${s.key}-${slot === "SIDE" ? "pave" : "large"}.jpg`, alt: s.alt, headline: s.headline, tagline: s.tagline, cta: s.cta, bg: s.bg, fg: s.fg, link: s.link, house: true, status: "PUBLISHED" as const, weight: 1 };
    const existing = await db.banner.findFirst({ where: { title }, select: { id: true } });
    if (existing) { await db.banner.update({ where: { id: existing.id }, data }); updated++; }
    else { await db.banner.create({ data: { ...data, title, startsAt: new Date() } }); created++; }
  }
  let etapes = 0;
  for (const [k, e] of ETAPES.entries()) {
    const s = SITES.find((x) => x.key === e.key)!;
    const title = `Maison — ${s.advertiser} — VOYAGE`;
    if (await db.banner.count({ where: { title } })) continue;
    await db.banner.create({ data: { title, advertiser: s.advertiser, slot: "VOYAGE", kind: "CARD", place: e.place, rank: k + 1, image: `/pub/${s.key}-logo.png`, photo: `/pub/voyage/${e.photo}.jpg`, photoCredit: e.photoCredit, photoSource: e.photoSource, alt: s.alt, headline: e.headline, tagline: e.tagline, cta: s.cta, link: s.link, house: true, status: "PUBLISHED", startsAt: new Date() } });
    etapes++;
  }
  console.log(`Voyage de l'accueil : ${etapes} étapes créées.`);
  console.log(`Campagnes maison : ${created} créées, ${updated} mises à jour (${SITES.length} sites × ${SLOTS.length} emplacements).`);
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
