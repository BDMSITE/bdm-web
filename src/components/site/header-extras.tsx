"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ChevronRight, Menu, Search, X } from "lucide-react";
import { NAV } from "./nav-data";
import { logoutAction } from "@/lib/actions/auth";

/* Navigation principale (grand écran) : la rubrique ouverte est soulignée en jaune. */

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigation principale" className="hidden self-stretch xl:block">
      <ul className="flex h-full items-stretch">
        {NAV.map((n) => {
          const ici = pathname === n.href || pathname.startsWith(`${n.href}/`);
          return (
            <li key={n.href} className="flex">
              <Link
                href={n.href}
                aria-current={ici ? "page" : undefined}
                className={`relative flex items-center whitespace-nowrap px-3 text-[0.95rem] font-semibold transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-1 after:origin-left after:bg-accent after:transition-transform after:duration-200 hover:text-primary hover:after:scale-x-100 motion-reduce:after:transition-none ${ici ? "text-primary-dark after:scale-x-100" : "text-ink after:scale-x-0"}`}
              >
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/* Fil d'Ariane systématique sous la navigation (proposition 3). */

const LABELS: Record<string, string> = {
  emploi: "Emploi & stages",
  "offre-exemple": "Développeur full-stack h/f",
  recruteurs: "Espace recruteur",
  magazine: "Magazine",
  "article-exemple": "Retour à Cotonou",
  "beninois-qui-comptent": "Béninois qui comptent",
  "retour-au-pays": "Retour au pays",
  communaute: "Communauté",
  membres: "Membres",
  "aichatou-s": "Aïchatou S.",
  associations: "Associations",
  entreprises: "Entreprises",
  artistes: "Artistes & groupes",
  adresses: "Bonnes adresses",
  "adresse-exemple": "Chez Maman Bénin",
  agenda: "Agenda",
  "evenement-exemple": "Pique-nique des Béninois d'IDF",
  avantages: "Bons plans",
  annonces: "Petites annonces",
  pratique: "Pratique",
  "chercher-trouver": "Entraide : chercher / trouver",
  anciens: "Anciens élèves & promotions",
  "hors-ligne": "Hors connexion",
  accueil: "Accueil & hébergement",
  memoire: "Mémoire & racines",
  hcbe: "Le HCBE",
  annonceurs: "Annonceurs",
  mot: "Mot-clé",
  exemple: "Retour au pays",
  recherche: "Recherche",
  publier: "Publier",
  connexion: "Connexion",
  contact: "Contact",
  compte: "Mon espace",
  profil: "Mon profil public",
  publications: "Mes publications",
  alertes: "Mes alertes",
  cv: "Mon CV",
  candidatures: "Mes candidatures",
  favoris: "Mes favoris",
  securite: "Sécurité",
  donnees: "Mes données",
  legal: "Informations légales",
  "mentions-legales": "Mentions légales",
  confidentialite: "Confidentialité",
  cgu: "CGU",
  inscription: "Créer un compte",
  "pme-fintech": "PME Fintech",
  "benin-diaspora-idf": "Bénin Diaspora IDF",
  "gangbe-brass": "Gangbé Brass Band",
  "annonce-exemple": "Billet Paris–Cotonou",
  "angelique-kidjo": "Angélique Kidjo",
  competences: "Compétences de la diaspora",
  messages: "Mes messages",
  "candidatures-recues": "Candidatures reçues",
  modifier: "Modifier",
  "les-agudas": "Les Agudas",
  en: "English",
  roots: "Roots",
};

function labelFor(seg: string) {
  if (LABELS[seg]) return LABELS[seg];
  if (/^c[a-z0-9]{20,}$/.test(seg)) return "Modifier"; // identifiant technique
  const s = decodeURIComponent(seg).replace(/^wp-/, "").replace(/-/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function Crumbs() {
  const pathname = usePathname();
  if (pathname === "/" || pathname.startsWith("/admin")) return null;

  const parts = pathname.split("/").filter(Boolean);
  // /legal est un segment sans page propre : on ne le rend pas cliquable
  const crumbs = parts.map((seg, i) => ({
    seg,
    label: labelFor(seg),
    href: "/" + parts.slice(0, i + 1).join("/"),
    clickable: !(seg === "legal" || seg === "mot" || seg === "pratique" || seg === "en"),
  }));

  return (
    <nav aria-label="Fil d'Ariane" className="border-b border-line bg-paper-2">
      <ol className="flex min-h-11 w-full flex-wrap items-center gap-x-2 gap-y-0.5 py-2 pl-4 pr-36 text-sm font-semibold text-muted sm:pl-6">
        <li>
          <Link href="/" className="whitespace-nowrap hover:text-primary">Accueil</Link>
        </li>
        {crumbs.map((c, i) => (
          <li key={c.href} className={`items-center gap-x-2 ${i > 0 && i === crumbs.length - 1 ? "hidden sm:flex" : "flex"}`}>
            <span aria-hidden>›</span>
            {i === crumbs.length - 1 ? (
              <span aria-current="page" className="font-bold text-primary-dark">{c.label}</span>
            ) : c.clickable ? (
              <Link href={c.href} className="whitespace-nowrap hover:text-primary">{c.label}</Link>
            ) : (
              <span className="whitespace-nowrap">{c.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}


/* Menu mobile plein écran : <dialog> natif (touche Échap et focus gérés par le navigateur). */

export function MobileMenu({ user }: { user: { name: string | null; staff: boolean } | null }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const close = () => ref.current?.close();

  /* Une page s'ouvre, ou l'écran devient large : le menu se referme. */
  useEffect(() => { ref.current?.close(); }, [pathname]);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const onChange = () => { if (mq.matches) ref.current?.close(); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const bouton = "flex min-h-12 items-center justify-center rounded px-4 text-center font-bold";

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="flex h-11 shrink-0 items-center gap-2 rounded bg-primary px-3.5 text-sm font-bold text-white hover:bg-primary-dark xl:hidden"
        aria-label="Ouvrir le menu"
        aria-haspopup="dialog"
      >
        <Menu aria-hidden className="h-5 w-5" /> Menu
      </button>

      <dialog ref={ref} aria-label="Menu" className="menu-mobile wax-bg bg-primary-darker text-white">
        <div className="flex min-h-full flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between px-5">
            <Link href="/" onClick={close} className="font-display text-xl font-extrabold">
              Béninois<span className="font-script text-[1.4rem] font-semibold text-accent"> du Monde</span>
            </Link>
            <button type="button" onClick={close} aria-label="Fermer le menu" className="-mr-2 flex h-11 w-11 items-center justify-center hover:text-accent">
              <X aria-hidden className="h-6 w-6" />
            </button>
          </div>

          <form action="/recherche" className="mx-5 mt-1 flex items-center gap-3 rounded bg-white px-4 text-ink">
            <Search aria-hidden className="h-5 w-5 shrink-0 text-muted" />
            <input type="search" name="q" aria-label="Rechercher sur le site" placeholder="Rechercher sur le site" className="h-12 w-full bg-transparent text-base placeholder:text-muted focus:outline-none" />
          </form>

          <nav aria-label="Navigation principale" className="flex-1 px-5 py-4">
            <ul className="divide-y divide-white/15">
              {[...NAV, { label: "Mémoire & racines", href: "/memoire" }, { label: "Entraide", href: "/pratique/chercher-trouver" }].map((n) => {
                const ici = pathname === n.href || pathname.startsWith(`${n.href}/`);
                return (
                  <li key={n.href}>
                    <Link href={n.href} onClick={close} aria-current={ici ? "page" : undefined} className={`flex min-h-13 items-center justify-between font-display text-xl font-bold hover:text-accent ${ici ? "text-accent" : ""}`}>
                      {n.label}
                      <ChevronRight aria-hidden className="h-5 w-5 text-white/60" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <ul className="mt-3 flex flex-wrap gap-x-6">
              {[{ label: "Le HCBE", href: "/hcbe" }, { label: "Contact", href: "/contact" }, { label: "English", href: "/en/roots" }].map((n) => (
                <li key={n.href}>
                  <Link href={n.href} onClick={close} className="flex min-h-11 items-center text-white/85 hover:text-accent">{n.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="grid shrink-0 grid-cols-2 gap-3 px-5 pb-6">
            {user ? (
              <>
                <Link href="/compte" onClick={close} className={`${bouton} bg-white text-primary-darker`}>Mon espace</Link>
                <Link href="/publier" onClick={close} className={`${bouton} bg-accent text-ink`}>Publier</Link>
                {user.staff && <Link href="/admin" onClick={close} className={`${bouton} border border-white/50 hover:border-accent hover:text-accent`}>Administration</Link>}
                <form action={logoutAction} className={user.staff ? "" : "col-span-2"}>
                  <button className={`${bouton} w-full text-white/85 hover:text-accent`}>Se déconnecter</button>
                </form>
              </>
            ) : (
              <>
                <Link href="/inscription" onClick={close} className={`${bouton} bg-accent text-ink`}>Rejoindre</Link>
                <Link href="/connexion" onClick={close} className={`${bouton} border border-white/50 hover:border-accent hover:text-accent`}>Se connecter</Link>
                <Link href="/publier" onClick={close} className={`${bouton} col-span-2 text-white/85 hover:text-accent`}>Publier un contenu</Link>
              </>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
