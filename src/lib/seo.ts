import type { Metadata } from "next";
import type { ContentFull } from "./content";
import { SITE_URL } from "./site-url";
import { contentHref, CONTENT_LABEL } from "./routes";
import { estPublic } from "./profil-public";

/* Ce que lisent les moteurs de recherche : description par page, adresse de référence
   (les filtres « ?q= » ne créent pas de doublons) et fiches structurées. */

/** `en` : adresse de la version anglaise ; `fr` : adresse de la version française. */
export function metaPage(chemin: string, title: string, description: string, langues?: { fr: string; en: string }): Metadata {
  return { title, description, alternates: { canonical: chemin, ...(langues && { languages: { fr: langues.fr, en: langues.en } }) } };
}

/** Fiche structurée schema.org d'un contenu ; null quand il manque une information obligatoire. */
export function ficheStructuree(item: ContentFull): Record<string, unknown> | null {
  const url = `${SITE_URL}${contentHref(item.type, item.slug)}`;
  const image = item.cover ? [new URL(item.cover, SITE_URL).href] : undefined;
  const description = item.excerpt ?? item.body?.slice(0, 300) ?? CONTENT_LABEL[item.type];
  const lieu = { "@type": "Place", name: item.event?.venue ?? item.city ?? item.country ?? undefined, address: { "@type": "PostalAddress", addressLocality: item.city ?? undefined, addressCountry: item.country ?? undefined } };
  const auteur = item.ownerProfile ? { "@type": item.ownerProfile.user.accountType === "MEMBER" ? "Person" : "Organization", name: item.ownerProfile.displayName, ...(estPublic(item.ownerProfile) && { url: `${SITE_URL}/communaute/membres/${item.ownerProfile.slug}` }) } : null;
  const base = { "@context": "https://schema.org", url, image, description };

  if (item.type === "ARTICLE" || item.type === "MEMBER_ARTICLE") {
    return { ...base, "@type": "Article", headline: item.title.slice(0, 110), datePublished: item.publishedAt?.toISOString(), dateModified: item.updatedAt.toISOString(), author: auteur ?? { "@type": "Organization", name: "Béninois du Monde" }, publisher: { "@type": "Organization", name: "Béninois du Monde", url: SITE_URL } };
  }
  if (item.event) {
    return {
      ...base, "@type": "Event", name: item.title, startDate: item.event.startsAt.toISOString(), endDate: item.event.endsAt?.toISOString(),
      eventAttendanceMode: `https://schema.org/${item.event.isOnline ? "Online" : "Offline"}EventAttendanceMode`,
      location: item.event.isOnline ? { "@type": "VirtualLocation", url: item.event.ticketUrl ?? url } : lieu,
      organizer: auteur ?? undefined,
    };
  }
  /* Une offre sans employeur connu ne se déclare pas : Google exige le nom de l'entreprise. */
  if (item.job && item.ownerProfile && item.ownerProfile.user.accountType !== "MEMBER") {
    return { ...base, "@type": "JobPosting", title: item.title, description: item.body ?? description, datePosted: item.publishedAt?.toISOString(), validThrough: item.expiresAt?.toISOString(), hiringOrganization: auteur, jobLocation: lieu };
  }
  return null;
}
