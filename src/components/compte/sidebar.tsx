"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  LayoutDashboard,
  UserRound,
  FileText,
  Bell,
  FileUser,
  Send,
  Inbox,
  MessageSquare,
  Heart,
  ShieldCheck,
  DatabaseBackup,
  BadgeCheck,
  Home,
  UserPlus,
  BadgeEuro,
} from "lucide-react";

/* Menu de l'espace membre (CDC §7.16). */

const MENU = [
  { label: "Tableau de bord", href: "/compte", icon: LayoutDashboard },
  { label: "Mon profil public", href: "/compte/profil", icon: UserRound },
  { label: "Mes publications", href: "/compte/publications", icon: FileText },
  { label: "Mes alertes", href: "/compte/alertes", icon: Bell },
  { label: "Mon CV", href: "/compte/cv", icon: FileUser },
  { label: "Mes messages", href: "/compte/messages", icon: MessageSquare },
  { label: "Mes candidatures", href: "/compte/candidatures", icon: Send },
  { label: "Candidatures reçues", href: "/compte/candidatures-recues", icon: Inbox },
  { label: "Mes favoris", href: "/compte/favoris", icon: Heart },
  { label: "Mes compétences", href: "/compte/competences", icon: BadgeCheck },
  { label: "Ma fiche d'accueil", href: "/compte/accueil", icon: Home },
  { label: "Inviter mes proches", href: "/compte/inviter", icon: UserPlus },
  { label: "Mon adhésion", href: "/compte/adhesion", icon: BadgeEuro },
  { label: "Sécurité", href: "/compte/securite", icon: ShieldCheck },
  { label: "Mes données", href: "/compte/donnees", icon: DatabaseBackup },
];

export function CompteSidebar({ name, meta, adhesion = false, adherent = false }: { name: string; meta: string; adhesion?: boolean; adherent?: boolean }) {
  const pathname = usePathname();
  const menu = adhesion ? MENU : MENU.filter((m) => m.href !== "/compte/adhesion");
  /* Sur téléphone et tablette le menu est replié : la page demandée passe avant les 15 entrées. */
  const [ouvert, setOuvert] = useState(false);
  const estActif = (href: string) => (href === "/compte" ? pathname === "/compte" : pathname === href || pathname.startsWith(`${href}/`));
  const courant = menu.find((m) => estActif(m.href));
  return (
    <aside className="h-fit border border-line lg:sticky lg:top-22">
      <div className="flex items-center gap-3 border-b border-line bg-paper-2 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent font-display font-black text-ink">
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-bold leading-tight">{name}</p>
          {meta && <p className="text-xs text-muted">{meta}</p>}
          {adherent && <p className="mt-0.5 inline-block rounded bg-primary px-1.5 py-0.5 text-xs font-bold text-white">Membre HCBE</p>}
        </div>
      </div>
      <button
        type="button"
        aria-expanded={ouvert}
        aria-controls="menu-compte"
        onClick={() => setOuvert((o) => !o)}
        className="flex min-h-12 w-full items-center gap-2.5 px-5 font-bold text-primary lg:hidden"
      >
        {courant?.label ?? "Mon espace"}
        <span className="ml-auto flex items-center gap-1 text-sm">
          {ouvert ? "Fermer" : "Changer de page"}
          <ChevronDown aria-hidden className={`h-4 w-4 ${ouvert ? "rotate-180" : ""}`} strokeWidth={2.5} />
        </span>
      </button>
      <nav id="menu-compte" aria-label="Mon espace" className={`p-2 text-[0.95rem] lg:block ${ouvert ? "border-t border-line lg:border-t-0" : "hidden"}`}>
        {menu.map((m) => {
          const active = estActif(m.href);
          return (
            <Link
              key={m.href}
              href={m.href}
              onClick={() => setOuvert(false)}
              aria-current={active ? "page" : undefined}
              className={`mb-0.5 flex items-center gap-2.5 whitespace-nowrap rounded px-3 py-2.5 font-semibold lg:py-2 ${
                active ? "bg-primary text-white" : "text-ink-2 hover:bg-primary-faint hover:text-primary"
              }`}
            >
              <m.icon aria-hidden className="h-4 w-4 shrink-0" strokeWidth={2.2} />
              {m.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
