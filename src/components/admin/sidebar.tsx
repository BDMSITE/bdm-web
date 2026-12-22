"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { espaceActif, espacesPour } from "./nav";

/* Menu du back-office (ordinateur) : 7 espaces, chacun avec une phrase qui dit ce qu'on y trouve.
   L'espace ouvert se fond dans la page, comme un intercalaire de classeur.
   Les pastilles viennent de la base (layout), par identifiant d'espace. */

export type AdminNavProps = {
  badges?: Record<string, number>;
  user?: { name: string; roleLabel: string };
  /** Restreint la navigation à ces pages (rôle Régie). */
  only?: string[];
};

export function AdminSidebar({ badges = {}, user, only }: AdminNavProps) {
  const pathname = usePathname();
  const actif = espaceActif(pathname)?.id;
  const initiale = (user?.name ?? "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <aside className="wax-bg-soft sticky top-0 flex h-screen w-64 shrink-0 flex-col bg-primary-darker text-white max-lg:hidden">
      <Link href={only?.[0] ?? "/admin"} className="block px-6 pb-2 pt-6">
        <span className="block font-display text-xl font-extrabold leading-tight">Béninois du Monde</span>
        <span className="mt-0.5 block text-sm text-white/70">Espace de gestion</span>
      </Link>

      <nav aria-label="Espaces" className="flex-1 overflow-y-auto overflow-x-hidden py-4 pl-3">
        <ul className="space-y-1">
          {espacesPour(only).map((e) => {
            const ouvert = e.id === actif;
            const n = badges[e.id];
            return (
              <li key={e.id}>
                <Link
                  href={e.pages[0].href}
                  aria-current={ouvert ? "page" : undefined}
                  className={`relative flex items-center gap-3.5 rounded-l-2xl py-2.5 pl-4 pr-4 transition-colors duration-150 ${
                    ouvert ? "bureau-onglet bg-paper-2 text-primary-darker" : "text-white hover:bg-white/10"
                  }`}
                >
                  <e.icon aria-hidden className="h-5 w-5 shrink-0" strokeWidth={2.1} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] font-bold leading-5">{e.label}</span>
                    <span className={`block truncate text-xs leading-4 ${ouvert ? "text-ink-2" : "text-white/70"}`}>{e.desc}</span>
                  </span>
                  {n ? (
                    <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-extrabold tabular-nums text-ink">
                      {n}<span className="sr-only"> à traiter</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {user && (
        <Link href="/compte" className="m-3 flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors duration-150 hover:bg-white/10">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 font-display font-bold">{initiale}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{user.name}</span>
            <span className="block text-xs text-white/70">{user.roleLabel}</span>
          </span>
        </Link>
      )}
    </aside>
  );
}
