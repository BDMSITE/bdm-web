"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Menu, X } from "lucide-react";
import { espaceActif, espacesPour } from "./nav";
import type { AdminNavProps } from "./sidebar";

/* Navigation du back-office sur téléphone : quatre espaces au pouce en bas de l'écran,
   et « Menu » qui ouvre le plan complet. */

const EN_BAS = ["accueil", "valider", "publier", "membres"];

export function AdminMobileNav({ badges = {}, only }: AdminNavProps) {
  const pathname = usePathname();
  const plan = useRef<HTMLDialogElement>(null);
  const espaces = espacesPour(only);
  const actif = espaceActif(pathname)?.id;
  const bas = only ? espaces : espaces.filter((e) => EN_BAS.includes(e.id));
  const fermer = () => plan.current?.close();
  const case_ = "relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-bold";

  return (
    <>
      <nav aria-label="Espaces" className="fixed inset-x-0 bottom-0 z-30 flex gap-1 border-t border-line bg-paper px-2 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden">
        {bas.map((e) => (
          <Link key={e.id} href={e.pages[0].href} aria-current={e.id === actif ? "page" : undefined} className={`${case_} ${e.id === actif ? "bg-primary-light text-primary-darker" : "text-ink-2"}`}>
            <e.icon aria-hidden className="h-5 w-5" strokeWidth={2.1} />
            {e.label}
            {badges[e.id] ? <span className="absolute left-1/2 top-1 ml-2 rounded-full bg-accent px-1.5 text-[0.6875rem] font-extrabold leading-4 text-ink">{badges[e.id]}<span className="sr-only"> à traiter</span></span> : null}
          </Link>
        ))}
        {!only && (
          <button type="button" onClick={() => plan.current?.showModal()} className={`${case_} ${actif && !EN_BAS.includes(actif) ? "bg-primary-light text-primary-darker" : "text-ink-2"}`}>
            <Menu aria-hidden className="h-5 w-5" strokeWidth={2.1} />
            Menu
          </button>
        )}
      </nav>

      <dialog
        ref={plan}
        aria-label="Plan de l'espace de gestion"
        onClick={(e) => { if (e.target === e.currentTarget) fermer(); }}
        className="bureau bureau-feuille m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-paper p-0 text-ink lg:hidden"
      >
        <div className="sticky top-0 flex items-center justify-between bg-paper px-5 py-4">
          <p className="font-display text-lg font-extrabold">Où voulez-vous aller ?</p>
          <button type="button" onClick={fermer} aria-label="Fermer le menu" className="flex h-11 w-11 items-center justify-center rounded-full bg-paper-2 text-ink-2"><X aria-hidden className="h-5 w-5" /></button>
        </div>
        <div className="space-y-5 px-5 pb-8">
          {/* Accueil et Modération sont déjà en bas de l'écran. */}
          {espaces.filter((e) => e.pages.length > 1).map((e) => (
            <div key={e.id}>
              <p className="flex items-center gap-2 text-sm font-bold text-ink-2"><e.icon aria-hidden className="h-4 w-4" />{e.label}</p>
              <ul className="mt-1.5 divide-y divide-line rounded-2xl border border-line">
                {e.pages.map((p) => (
                  <li key={p.href}><Link href={p.href} onClick={fermer} className="block px-4 py-3 text-[0.9375rem] font-semibold">{p.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </dialog>
    </>
  );
}
