"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CornerDownLeft, Search } from "lucide-react";
import { TACHES } from "./nav";

/* « Que voulez-vous faire ? » : on décrit la tâche avec ses mots, le guide mène à la bonne page.
   Clavier : Ctrl/⌘ K pour ouvrir, flèches, Entrée, Échap. Repli : chercher un membre par son nom. */

const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const INDEX = TACHES.map((t) => ({ ...t, foin: plat(`${t.label} ${t.ou} ${t.mots}`) }));
const COURANTES = INDEX.filter((t) => ["Supprimer la publication d'un membre", "Écrire un article", "Annoncer un événement", "Trouver un membre", "Écrire et envoyer la lettre d'information", "Fermer ou rouvrir le site"].includes(t.label));

export function AdminGuide({ only }: { only?: string[] }) {
  const router = useRouter();
  const id = useId();
  const champ = useRef<HTMLInputElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [ouvert, setOuvert] = useState(false);
  const [sel, setSel] = useState(0);

  const choix = useMemo(() => {
    const permis = (h: string) => !only || only.some((o) => h.startsWith(o));
    const mots = plat(q).split(/\s+/).filter(Boolean);
    if (mots.length === 0) return (only ? INDEX : COURANTES).filter((t) => permis(t.href));
    const r: { label: string; ou: string; href: string }[] = INDEX.filter((t) => permis(t.href) && mots.every((m) => t.foin.includes(m))).slice(0, 7);
    if (!only && q.trim().length > 1) r.push({ label: `Chercher « ${q.trim()} » parmi les membres`, ou: "Membres", href: `/admin/communaute?q=${encodeURIComponent(q.trim())}` });
    return r;
  }, [q, only]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); champ.current?.focus(); }
    };
    const dehors = (e: PointerEvent) => { if (!boite.current?.contains(e.target as Node)) setOuvert(false); };
    document.addEventListener("keydown", touche);
    document.addEventListener("pointerdown", dehors);
    return () => { document.removeEventListener("keydown", touche); document.removeEventListener("pointerdown", dehors); };
  }, []);

  const aller = (href: string) => { setOuvert(false); setQ(""); setSel(0); champ.current?.blur(); router.push(href); };

  return (
    <div ref={boite} className="relative min-w-0 max-w-xl flex-1">
      <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" />
      <input
        ref={champ}
        type="text"
        role="combobox"
        aria-label="Que voulez-vous faire ?"
        aria-expanded={ouvert && choix.length > 0}
        aria-controls={`${id}-liste`}
        aria-activedescendant={ouvert && choix[sel] ? `${id}-${sel}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        placeholder="Que voulez-vous faire ?"
        value={q}
        onFocus={() => setOuvert(true)}
        onChange={(e) => { setQ(e.target.value); setSel(0); setOuvert(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOuvert(true); setSel((s) => Math.min(s + 1, choix.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
          else if (e.key === "Enter" && ouvert && choix[sel]) { e.preventDefault(); aller(choix[sel].href); }
          else if (e.key === "Escape" || e.key === "Tab") setOuvert(false);
        }}
        className="h-11 w-full rounded-full border border-line bg-paper pl-11 pr-4 text-[0.9375rem] placeholder:text-ink-2 focus:border-primary focus:outline-none sm:pr-20"
      />
      <kbd aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-sans text-xs text-muted max-sm:hidden">Ctrl K</kbd>
      {ouvert && (
        <div className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_16px_40px_-12px_rgb(1_55_31/0.28)]">
          {q.trim() === "" && <p className="px-4 pb-1 pt-3 text-xs text-muted">Écrivez avec vos mots : « ajouter un concert », « bloquer un compte »…</p>}
          <ul id={`${id}-liste`} role="listbox" aria-label="Actions proposées" className="max-h-[60dvh] overflow-y-auto p-1.5">
            {choix.map((t, i) => (
              <li
                key={t.label}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === sel}
                onPointerMove={() => setSel(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => aller(t.href)}
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${i === sel ? "bg-primary-light" : ""}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{t.label}</span>
                  <span className="block text-xs text-ink-2">{t.ou}</span>
                </span>
                {i === sel && <CornerDownLeft aria-hidden className="h-4 w-4 shrink-0 text-primary-dark max-sm:hidden" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
