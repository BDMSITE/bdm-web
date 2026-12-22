"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { espaceActif, espacesPour, pageActive } from "./nav";

/* Pages de l'espace ouvert, en onglets sous la barre du haut. Rien si l'espace n'a qu'une page. */

export function AdminOnglets({ only }: { only?: string[] }) {
  const pathname = usePathname();
  const liste = useRef<HTMLUListElement>(null);
  const espace = espacesPour(only).find((e) => e.id === espaceActif(pathname)?.id);

  /* Sur téléphone la rangée défile : on amène l'onglet ouvert à l'écran. */
  useEffect(() => {
    const ul = liste.current;
    const el = ul?.querySelector<HTMLElement>("[aria-current]");
    if (ul && el) ul.scrollLeft = el.offsetLeft - ul.offsetLeft - 24;
  }, [pathname]);

  if (!espace || espace.pages.length < 2) return null;
  return (
    <nav aria-label={`Pages : ${espace.label}`} className="border-b border-line">
      <ul ref={liste} className="relative flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] sm:px-8">
        {espace.pages.map((p) => {
          const active = pageActive(pathname, p);
          return (
            <li key={p.href} className="shrink-0">
              <Link
                href={p.href}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap border-b-[3px] px-3 py-3 text-sm transition-colors duration-150 ${
                  active ? "border-primary font-bold text-primary-darker" : "border-transparent font-semibold text-ink-2 hover:border-line hover:text-ink"
                }`}
              >
                {p.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
