/* L'aperçu des documents PDF (pdf.js) est servi depuis public/pdfjs/<version>/ et chargé seulement
   quand un visiteur arrive sur un document : il ne pèse rien sur les autres pages.
   Lancé par postinstall et build ; src/components/site/document-pdf.tsx utilise la même adresse. */
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const paquet = createRequire(import.meta.url).resolve("pdfjs-dist/package.json");
const { version } = JSON.parse(readFileSync(paquet, "utf8"));
const source = dirname(paquet);
const racine = join(dirname(import.meta.dirname), "public", "pdfjs");
const dossier = join(racine, version);
rmSync(racine, { recursive: true, force: true });
mkdirSync(join(dossier, "wasm"), { recursive: true });
// Version « legacy » : elle marche aussi sur les téléphones et navigateurs un peu anciens.
for (const f of ["pdf.min.mjs", "pdf.worker.min.mjs"]) copyFileSync(join(source, "legacy", "build", f), join(dossier, f));
// Polices de remplacement et images scannées (sans WebAssembly, que la sécurité du site interdit).
cpSync(join(source, "standard_fonts"), join(dossier, "standard_fonts"), { recursive: true });
for (const f of ["jbig2_nowasm_fallback.js", "openjpeg_nowasm_fallback.js"]) copyFileSync(join(source, "wasm", f), join(dossier, "wasm", f));
console.log(`Documents : lecteur pdf.js ${version} copié dans public/pdfjs/`);
