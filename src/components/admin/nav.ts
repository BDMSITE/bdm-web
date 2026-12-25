import {
  Home, Inbox, PenLine, Users, Landmark, Send, SlidersHorizontal, type LucideIcon,
} from "lucide-react";

/* Plan du back-office, en mots de tous les jours : 7 espaces au lieu de 19 entrées à plat.
   Un espace = une ligne du menu ; ses pages s'affichent en onglets en haut de l'écran.
   TACHES alimente la recherche « Que voulez-vous faire ? » : une tâche, des mots proches,
   la page qui la réalise. Ajouter une page = l'ajouter ici, le reste suit. */

export type PageAdmin = { label: string; href: string };
export type Espace = { id: string; label: string; desc: string; icon: LucideIcon; pages: PageAdmin[]; /** Chemins de l'espace qui ne sont pas un onglet (fiche à modifier). */ aussi?: string[] };

export const ESPACES: Espace[] = [
  { id: "accueil", label: "Accueil", desc: "Ce qui vous attend aujourd'hui", icon: Home, pages: [{ label: "Accueil", href: "/admin" }] },
  { id: "valider", label: "Modération", desc: "Publications, signalements", icon: Inbox, pages: [{ label: "Modération", href: "/admin/moderation" }] },
  {
    id: "publier", label: "Publier", desc: "Articles, emploi, agenda", icon: PenLine, aussi: ["/admin/contenus"],
    pages: [
      { label: "Articles", href: "/admin/redaction" },
      { label: "Emploi & stages", href: "/admin/emploi" },
      { label: "Agenda, adresses & annonces", href: "/admin/services" },
      { label: "Mémoire & portraits", href: "/admin/memoire" },
      { label: "Bandeau « En direct »", href: "/admin/direct" },
    ],
  },
  {
    id: "membres", label: "Membres", desc: "Comptes, experts, invitations", icon: Users,
    pages: [
      { label: "Tous les membres", href: "/admin/communaute" },
      { label: "Experts", href: "/admin/competences" },
      { label: "Invitations", href: "/admin/imports" },
      { label: "Adhésions", href: "/admin/adhesions" },
    ],
  },
  {
    id: "hcbe", label: "Le HCBE", desc: "Sections locales, consulats", icon: Landmark,
    pages: [
      { label: "Sections locales", href: "/admin/sections" },
      { label: "Ambassades & consulats", href: "/admin/consulats" },
    ],
  },
  {
    id: "diffuser", label: "Diffuser", desc: "Affiche, lettre, publicités", icon: Send,
    pages: [
      { label: "Affiche d'accueil", href: "/admin/affiche" },
      { label: "Photos de l'accueil", href: "/admin/accueil" },
      { label: "Lettre d'information", href: "/admin/newsletter" },
      { label: "Publicités", href: "/admin/regie" },
    ],
  },
  {
    id: "reglages", label: "Suivi & réglages", desc: "Chiffres, équipe, options du site", icon: SlidersHorizontal,
    pages: [
      { label: "Réglages", href: "/admin/parametres" },
      { label: "Chiffres", href: "/admin/statistiques" },
      { label: "Mots-clés", href: "/admin/mots-cles" },
      { label: "Historique", href: "/admin/journal" },
    ],
  },
];

const appartient = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

export function pageActive(pathname: string, p: PageAdmin) {
  if (p.href === "/admin") return pathname === "/admin";
  return appartient(pathname, p.href);
}

export function espaceActif(pathname: string) {
  return ESPACES.find((e) => e.pages.some((p) => pageActive(pathname, p)) || (e.aussi ?? []).some((a) => appartient(pathname, a)));
}

/** Espaces visibles : tout, ou seulement les pages autorisées (rôle Régie). */
export function espacesPour(only?: string[]): Espace[] {
  if (!only) return ESPACES;
  return ESPACES.map((e) => ({ ...e, pages: e.pages.filter((p) => only.includes(p.href)) })).filter((e) => e.pages.length > 0);
}

export type Tache = { label: string; ou: string; href: string; mots: string };

export const TACHES: Tache[] = [
  { label: "Supprimer la publication d'un membre", ou: "Modération", href: "/admin/moderation", mots: "moderation retirer enlever effacer contenu annonce non conforme valider refuser" },
  { label: "Traiter un signalement", ou: "Modération", href: "/admin/moderation?voir=signalements", mots: "plainte abus probleme signaler retirer" },
  { label: "Relire un avis entre membres", ou: "Modération", href: "/admin/moderation?voir=avis", mots: "recommandation temoignage" },
  { label: "Écrire un article", ou: "Publier", href: "/admin/redaction?nouveau=ARTICLE", mots: "magazine actualite nouveau redaction texte" },
  { label: "Modifier ou retirer un article", ou: "Publier", href: "/admin/redaction", mots: "corriger supprimer archiver magazine" },
  { label: "Publier une offre d'emploi", ou: "Publier", href: "/admin/emploi?nouveau=JOB", mots: "travail recrutement poste job" },
  { label: "Publier un stage", ou: "Publier", href: "/admin/emploi?nouveau=INTERNSHIP", mots: "alternance volontariat etudiant" },
  { label: "Annoncer un événement", ou: "Publier", href: "/admin/services?rubrique=EVENT&nouveau=EVENT", mots: "agenda date concert reunion fete" },
  { label: "Ajouter une bonne adresse", ou: "Publier", href: "/admin/services?rubrique=PLACE&nouveau=PLACE", mots: "restaurant commerce epicerie lieu" },
  { label: "Ajouter un bon plan", ou: "Publier", href: "/admin/services?rubrique=DEAL&nouveau=DEAL", mots: "reduction promotion code avantage" },
  { label: "Ajouter une petite annonce", ou: "Publier", href: "/admin/services?rubrique=CLASSIFIED&nouveau=CLASSIFIED", mots: "vendre acheter billet" },
  { label: "Ajouter une demande d'entraide", ou: "Publier", href: "/admin/services?rubrique=HELP_REQUEST&nouveau=HELP_REQUEST", mots: "chercher trouver aide besoin" },
  { label: "Relire une offre d'hébergement", ou: "Publier", href: "/admin/services?rubrique=ACCUEIL", mots: "accueil logement hote" },
  { label: "Ajouter un lieu de mémoire", ou: "Publier", href: "/admin/memoire?nouveau=MEMORY_PLACE", mots: "histoire monument musee racines" },
  { label: "Ajouter un portrait (Béninois qui comptent)", ou: "Publier", href: "/admin/memoire?nouveau=PORTRAIT", mots: "personnalite celebrite fiche" },
  { label: "Changer le bandeau qui défile en haut du site", ou: "Publier", href: "/admin/direct", mots: "ticker en direct epingler annonce" },
  { label: "Trouver un membre", ou: "Membres", href: "/admin/communaute", mots: "compte utilisateur chercher nom email" },
  { label: "Créer un compte pour quelqu'un", ou: "Membres", href: "/admin/communaute/nouveau", mots: "nouveau membre preparer profil inviter ajouter personne president" },
  { label: "Donner un titre officiel (badge)", ou: "Membres", href: "/admin/communaute", mots: "president bureau verifie certifie fonction hcbe" },
  { label: "Supprimer un compte", ou: "Membres", href: "/admin/communaute", mots: "effacer doublon membre desinscrire" },
  { label: "Bloquer ou débloquer un compte", ou: "Membres", href: "/admin/communaute", mots: "suspendre reactiver bannir" },
  { label: "Télécharger la liste des membres", ou: "Membres", href: "/admin/communaute", mots: "export csv excel annuaire" },
  { label: "Valider un expert", ou: "Membres", href: "/admin/competences", mots: "competences mentor specialiste" },
  { label: "Envoyer les invitations", ou: "Membres", href: "/admin/imports", mots: "import inviter excel base ancien" },
  { label: "Voir les adhésions", ou: "Membres", href: "/admin/adhesions", mots: "cotisation paiement adherent" },
  { label: "Ajouter une section locale", ou: "Le HCBE", href: "/admin/sections", mots: "bureau pays region responsable" },
  { label: "Ajouter une ambassade ou un consulat", ou: "Le HCBE", href: "/admin/consulats", mots: "representation adresse telephone" },
  { label: "Souhaiter une fête ou faire une grande annonce sur l'accueil", ou: "Diffuser", href: "/admin/affiche", mots: "affiche voeux noel nouvel an fete image popup fenetre flyer" },
  { label: "Changer les étapes du voyage de l'accueil", ou: "Diffuser", href: "/admin/regie", mots: "preparez votre voyage au pays route zemidjan etape partenaire photo abomey grand-popo cotonou" },
  { label: "Changer les photos en haut de l'accueil", ou: "Diffuser", href: "/admin/accueil", mots: "image couverture page principale table fete gens lieux rentrer manque" },
  { label: "Écrire et envoyer la lettre d'information", ou: "Diffuser", href: "/admin/newsletter", mots: "newsletter mail email abonnes" },
  { label: "Gérer les publicités et partenaires", ou: "Diffuser", href: "/admin/regie", mots: "regie campagne banniere annonceur" },
  { label: "Fermer ou rouvrir le site", ou: "Réglages", href: "/admin/parametres", mots: "maintenance pause message visiteurs" },
  { label: "Mettre les liens Facebook, Instagram, WhatsApp", ou: "Réglages", href: "/admin/parametres", mots: "reseaux sociaux linkedin youtube tiktok" },
  { label: "Ajouter une personne à l'équipe", ou: "Réglages", href: "/admin/parametres?onglet=equipe", mots: "administrateur role acces droits collegue" },
  { label: "Changer les règles du site", ou: "Réglages", href: "/admin/parametres?onglet=regles", mots: "securite limite quota validation tarif option" },
  { label: "Vérifier que tout fonctionne", ou: "Réglages", href: "/admin/parametres?onglet=technique", mots: "panne etat service technique developpeur" },
  { label: "Voir les chiffres du site", ou: "Suivi", href: "/admin/statistiques", mots: "statistiques vues inscriptions pays" },
  { label: "Ranger les mots-clés", ou: "Suivi", href: "/admin/mots-cles", mots: "tag theme secteur fusionner" },
  { label: "Savoir qui a fait quoi", ou: "Suivi", href: "/admin/journal", mots: "historique journal activite" },
];
