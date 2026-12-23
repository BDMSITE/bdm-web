"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronUp, Map as MapIcon, Search } from "lucide-react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { MapData, ThemeCarte } from "@/lib/content";

/* Bande « carte de la diaspora » — carte interactive MapLibre + OpenStreetMap : filtres
   par thème (membres, adresses, événements, offres…), pastilles de comptage pour les villes, épingles cliquables pour les
   contenus. Toujours ouverte sur l'accueil (`fixe`), repliée ailleurs. Données réelles (props). */

const THEMES: { key: ThemeCarte; label: string }[] = [
  { key: "membres", label: "Membres" },
  { key: "afrodescendants", label: "Afrodescendants" },
  { key: "associations", label: "Associations" },
  { key: "adresses", label: "Bonnes adresses" },
  { key: "evenements", label: "Événements" },
  { key: "offres", label: "Emploi & stages" },
  { key: "annonces", label: "Petites annonces" },
  { key: "entraide", label: "Entraide" },
  { key: "bonsplans", label: "Bons plans" },
  { key: "memoire", label: "Lieux de mémoire" },
];

/* `fixe` : sur l'accueil, la carte est une section de la page, sans bouton pour la replier. */
export function MapBand({ fixe = false, data, membres, pays, theme }: { fixe?: boolean; data: MapData; membres: number; pays: number; theme?: string }) {
  const [open, setOpen] = useState(fixe);
  const [actifs, setActifs] = useState<Set<ThemeCarte>>(() => new Set([THEMES.find((t) => t.key === theme)?.key ?? "membres"]));
  /* Une rubrique vide n'a rien à montrer : pas de case à cocher pour elle. */
  const themes = THEMES.filter((t) => t.key === "membres" || actifs.has(t.key) || data[t.key].length > 0);
  /* Arrivée par « Voir sur la carte » : on cadre les points de la rubrique, sinon ceux du Bénin s'empilent sur la vue du monde. */
  const [cadre] = useState<[[number, number], [number, number]] | null>(() => {
    const points = data[THEMES.find((t) => t.key === theme)?.key ?? "membres"];
    if (!theme || points.length === 0) return null;
    const lng = points.map((p) => p.lng);
    const lat = points.map((p) => p.lat);
    return [[Math.min(...lng), Math.min(...lat)], [Math.max(...lng), Math.max(...lat)]];
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);

  /* Création de la carte à l'ouverture. */
  useEffect(() => {
    if (!open || !containerRef.current || mapRef.current) return;
    try {
      /* Worker servi par le site (copié par scripts/copier-carte.mjs) : sans cette ligne, carte grise. */
      maplibregl.setWorkerUrl(`/maplibre/worker-${maplibregl.getVersion()}.mjs`);
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: {
          version: 8,
          sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: "© OpenStreetMap" } },
          layers: [{ id: "osm", type: "raster", source: "osm" }],
        },
        bounds: cadre ?? [[-82, -8], [118, 55]],
        /* Cadrage serré : la recherche (en haut sur téléphone) et la liste des thèmes (à gauche sur ordinateur) ne couvrent rien. */
        fitBoundsOptions: cadre
          ? { maxZoom: 9, padding: containerRef.current.clientWidth >= 640 ? { top: 50, bottom: 40, left: 310, right: 70 } : { top: 100, bottom: 50, left: 40, right: 60 } }
          : { padding: { top: 30, bottom: 30, left: 70, right: 70 } },
        minZoom: 0.8,
        maxZoom: 12,
        attributionControl: { compact: true },
      });
      map.scrollZoom.disable();
      map.dragRotate.disable();
      map.touchZoomRotate.disableRotation();
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      mapRef.current = map;
    } catch {
      // WebGL indisponible : le fond du conteneur sert de repli, sans planter la page.
      return;
    }
    return () => {
      for (const m of markersRef.current) m.remove();
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [open, cadre]);

  /* Marqueurs : reconstruits à chaque changement de thème. */
  useEffect(() => {
    const map = mapRef.current;
    if (!open || !map) return;
    for (const m of markersRef.current) m.remove();
    markersRef.current = [];
    for (const t of THEMES) {
      if (!actifs.has(t.key)) continue;
      const points = data[t.key];
      const max = Math.max(1, ...points.map((v) => v.n));
      for (const v of points) {
        let el: HTMLElement;
        if (v.pin) {
          const a = document.createElement("a");
          a.href = v.href;
          a.className = `bdm-pin bdm-pin-${t.key}`;
          a.title = v.name;
          a.setAttribute("aria-label", `${t.label} : ${v.name}`);
          el = a;
        } else {
          const b = document.createElement("a");
          b.href = v.href;
          b.className = `bdm-ball bdm-ball-${t.key}${v.n >= max / 2 && v.n > 1 ? " bdm-ball-big" : ""}`;
          b.textContent = String(v.n);
          const quoi = v.n === 1 ? `1 ${t.label.toLowerCase().replace(/s$/, "")}` : `${v.n} ${t.label.toLowerCase()}`;
          b.title = `${v.name} — ${quoi}`;
          b.setAttribute("aria-label", `${quoi}, ${v.name}`);
          el = b;
        }
        markersRef.current.push(new maplibregl.Marker({ element: el, anchor: v.pin ? "bottom" : "center" }).setLngLat([v.lng, v.lat]).addTo(map));
      }
    }
  }, [open, actifs, data]);

  const toggle = (k: ThemeCarte) =>
    setActifs((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  return (
    <section id={fixe ? undefined : "carte"} aria-label="Carte de la diaspora">
      {!open && (
        <div className="relative">
          <button
            onClick={() => setOpen(true)}
            aria-expanded={false}
            className="absolute bottom-0 right-2 flex h-11 items-center gap-2 px-3 text-sm font-bold text-primary hover:text-primary-dark sm:right-4"
          >
            <MapIcon aria-hidden className="h-4 w-4" />
            Ouvrir la carte
          </button>
        </div>
      )}

      {open && (
        <div className={fixe ? "" : "border-b border-line"}>
          <div className="relative">
            <div ref={containerRef} className="h-[420px] w-full bg-primary-light" />

            <div className="absolute left-4 top-4 z-10 w-[240px] space-y-4 sm:w-[260px]">
              <form action="/recherche" className="flex items-center gap-2 bg-paper px-3 shadow-md">
                <Search aria-hidden className="h-4 w-4 shrink-0 text-muted" />
                <input type="search" name="q" aria-label="Rechercher un pays, une région ou une ville" placeholder="Pays, région ou ville" className="h-11 w-full bg-transparent text-sm focus:outline-none" />
              </form>

              <div className="hidden bg-paper p-4 shadow-md sm:block">
                <p className="text-sm font-bold">Afficher sur la carte</p>
                <div className="mt-2.5 space-y-2">
                  {themes.map((t) => (
                    <label key={t.key} className="flex items-center gap-2.5 text-sm text-ink-2">
                      <input type="checkbox" checked={actifs.has(t.key)} onChange={() => toggle(t.key)} className="h-4 w-4 accent-primary" />
                      <span className="flex-1">{t.label}</span>
                      <span className="text-xs tabular-nums text-muted">{data[t.key].reduce((s, p) => s + p.n, 0)}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-3 border-t border-line pt-2.5 text-xs font-bold text-muted">
                  {membres.toLocaleString("fr-FR")} membre{membres > 1 ? "s" : ""} · <span className="text-primary">{pays} pays</span>
                </p>
              </div>
            </div>
          </div>

          {/* Sur téléphone, les thèmes passent sous la carte pour ne pas la recouvrir. */}
          <div role="group" aria-label="Afficher sur la carte" className="flex gap-2 overflow-x-auto px-4 py-3 sm:hidden">
            {themes.map((t) => (
              <button key={t.key} type="button" aria-pressed={actifs.has(t.key)} onClick={() => toggle(t.key)} className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-semibold ${actifs.has(t.key) ? "border-primary bg-primary text-white" : "border-line bg-paper text-ink-2"}`}>
                {t.label} ({data[t.key].reduce((s, p) => s + p.n, 0)})
              </button>
            ))}
          </div>

          <div className={fixe ? "hidden" : "flex justify-center"}>
            <button
              onClick={() => setOpen(false)}
              aria-expanded
              className="flex h-11 items-center gap-2 whitespace-nowrap px-5 text-sm font-bold text-primary hover:text-primary-dark"
            >
              <ChevronUp aria-hidden className="h-4 w-4" strokeWidth={2.5} />
              Replier la carte
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
