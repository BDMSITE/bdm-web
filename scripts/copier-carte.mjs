/* La carte (MapLibre) fait dessiner ses tuiles par un « worker », un fichier à part qu'elle cherche
   à côté du code compilé, où Next ne le met pas : sans lui, la carte reste grise. On le sert donc
   depuis public/maplibre/, avec la version dans le nom pour suivre les mises à jour sans vieux cache.
   Lancé par postinstall et build ; src/components/site/map-band.tsx utilise la même adresse. */
import { copyFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const paquet = createRequire(import.meta.url).resolve("maplibre-gl/package.json");
const { version } = JSON.parse(readFileSync(paquet, "utf8"));
const dossier = join(dirname(import.meta.dirname), "public", "maplibre");
rmSync(dossier, { recursive: true, force: true });
mkdirSync(dossier, { recursive: true });
copyFileSync(join(dirname(paquet), "dist", "maplibre-gl-worker.mjs"), join(dossier, `worker-${version}.mjs`));
console.log(`Carte : worker MapLibre ${version} copié dans public/maplibre/`);
