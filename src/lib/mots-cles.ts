import { slugify } from "@/lib/slug";

/** Mots-clés saisis « a, b, c » → noms uniques. « Santé » et « sante » donnent la même
    adresse : un seul est gardé, sinon la base refuse tout l'enregistrement. */
export function parseKeywords(s: string, max = 15) {
  const vus = new Map<string, string>();
  for (const nom of s.split(",").map((k) => k.trim()).filter(Boolean)) {
    const slug = slugify(nom);
    if (slug && !vus.has(slug)) vus.set(slug, nom);
  }
  return [...vus.values()].slice(0, max);
}

/* Clause Prisma `create` des mots-clés d'un contenu ou d'un profil (famille THEME). */
export function keywordsCreate(names: string[]) {
  return names.map((name) => ({
    keyword: {
      connectOrCreate: {
        where: { slug: slugify(name) },
        create: { name, slug: slugify(name), family: "THEME" as const },
      },
    },
  }));
}
