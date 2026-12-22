"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { version } from "pdfjs-dist/package.json";
import { ChevronLeft, ChevronRight, Download, ExternalLink, FileText } from "lucide-react";
import { poids } from "@/lib/document-regles";

/* Document PDF joint à une fiche : on le feuillette page par page (doigt, flèches ou clavier) et on
   le télécharge. Le lecteur n'est chargé qu'à l'approche du document, et seules les pages proches
   sont dessinées. Si l'aperçu échoue, les deux boutons restent utilisables. */

const BASE = `/pdfjs/${version}/`;
type Lecteur = typeof import("pdfjs-dist");

async function ouvrir(url: string) {
  const adresse = `${BASE}pdf.min.mjs`;
  const pdfjs = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ adresse)) as Lecteur;
  pdfjs.GlobalWorkerOptions.workerSrc = `${BASE}pdf.worker.min.mjs`;
  return pdfjs.getDocument({ url, standardFontDataUrl: `${BASE}standard_fonts/`, wasmUrl: `${BASE}wasm/`, useWasm: false, disableRange: true });
}

function PagePdf({ pdf, numero }: { pdf: PDFDocumentProxy; numero: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [texte, setTexte] = useState("");
  useEffect(() => {
    let fini = false;
    let arreter: (() => void) | undefined;
    (async () => {
      const page = await pdf.getPage(numero);
      const canvas = ref.current;
      const cadre = canvas?.parentElement;
      if (fini || !canvas || !cadre) return;
      const base = page.getViewport({ scale: 1 });
      const echelle = Math.min(cadre.clientWidth / base.width, cadre.clientHeight / base.height);
      const densite = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      const viewport = page.getViewport({ scale: echelle * densite });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(base.width * echelle)}px`;
      const rendu = page.render({ canvas, viewport });
      arreter = () => rendu.cancel();
      await rendu.promise;
      const contenu = await page.getTextContent();
      if (!fini) setTexte(contenu.items.map((t) => ("str" in t ? t.str : "")).join(" "));
    })().catch(() => {}); // rendu annulé (page quittée) ou page illisible : le cadre reste vide
    return () => { fini = true; arreter?.(); };
  }, [pdf, numero]);
  // Le texte placé dans le canvas n'est pas affiché : il est lu par les lecteurs d'écran.
  return <canvas ref={ref} className="h-auto max-h-full max-w-full bg-white shadow-sm">{texte}</canvas>;
}

/* Ordinateur : flèches sur les côtés. Téléphone : sous la page, pour ne pas cacher le texte. */
const COTE = "absolute top-1/2 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-ink/80 text-white hover:bg-ink disabled:hidden sm:grid";
const DESSOUS = "grid h-11 w-11 place-items-center rounded-full border-2 border-line text-ink hover:border-primary hover:text-primary disabled:opacity-35 sm:hidden";

export function DocumentPdf({ url, titre, taille }: { url: string; titre: string; taille: number | null }) {
  const cadre = useRef<HTMLElement>(null);
  const piste = useRef<HTMLDivElement>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [format, setFormat] = useState(210 / 297);
  const [page, setPage] = useState(1);
  const [echec, setEchec] = useState(false);

  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    let fini = false;
    let fermer: (() => void) | undefined;
    const vu = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      vu.disconnect();
      ouvrir(url)
        .then(async (tache) => {
          fermer = () => void tache.destroy();
          if (fini) return fermer();
          const doc = await tache.promise;
          const v = (await doc.getPage(1)).getViewport({ scale: 1 });
          if (!fini) { setFormat(v.width / v.height); setPdf(doc); }
        })
        .catch(() => { if (!fini) setEchec(true); });
    }, { rootMargin: "400px" });
    vu.observe(el);
    return () => { fini = true; vu.disconnect(); fermer?.(); };
  }, [url]);

  const aller = useCallback((n: number) => {
    const p = piste.current;
    p?.scrollTo({ left: (n - 1) * p.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  const total = pdf?.numPages ?? 0;
  const infos = ["PDF", total ? `${total} page${total > 1 ? "s" : ""}` : null, taille ? poids(taille) : null].filter(Boolean).join(" · ");

  return (
    <section ref={cadre} aria-label={`Document : ${titre}`} className="mt-10 max-w-3xl overflow-hidden rounded-lg border border-line">
      <div className="flex items-start gap-3 border-b border-line p-4">
        <FileText aria-hidden className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
        <div className="min-w-0">
          <h2 className="break-words font-bold leading-snug">{titre}</h2>
          <p className="text-sm text-ink-2">{infos}</p>
        </div>
      </div>

      {echec ? (
        <p role="status" className="bg-paper-2 p-6 text-ink-2">L&apos;aperçu ne s&apos;affiche pas sur cet appareil. Vous pouvez ouvrir ou télécharger le document ci-dessous.</p>
      ) : (
        <div className="relative bg-paper-2">
          <div
            ref={piste}
            role="group"
            tabIndex={0}
            aria-label="Pages du document"
            onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth) + 1)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              aller(Math.min(total, Math.max(1, page + (e.key === "ArrowRight" ? 1 : -1))));
            }}
            className="flex max-h-[85svh] w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary [&::-webkit-scrollbar]:hidden"
            style={{ aspectRatio: format }}
          >
            {pdf
              ? Array.from({ length: total }, (_, i) => (
                  <div key={i} className="flex h-full w-full shrink-0 snap-center items-center justify-center">
                    {Math.abs(i + 1 - page) <= 2 && <PagePdf pdf={pdf} numero={i + 1} />}
                  </div>
                ))
              : <p className="m-auto text-sm text-ink-2">Chargement de l&apos;aperçu…</p>}
          </div>
          {total > 1 && (
            <>
              <button type="button" aria-label="Page précédente" disabled={page <= 1} onClick={() => aller(page - 1)} className={`${COTE} left-2`}><ChevronLeft aria-hidden className="h-6 w-6" /></button>
              <button type="button" aria-label="Page suivante" disabled={page >= total} onClick={() => aller(page + 1)} className={`${COTE} right-2`}><ChevronRight aria-hidden className="h-6 w-6" /></button>
            </>
          )}
        </div>
      )}

      {total > 1 && <div aria-hidden className="h-1 bg-line"><div className="h-full bg-primary transition-[width]" style={{ width: `${(page / total) * 100}%` }} /></div>}
      <div className="flex flex-wrap items-center gap-3 p-4">
        <a href={`${url}?download=1`} download className="inline-flex min-h-11 items-center gap-2 rounded bg-primary px-5 font-bold text-white hover:bg-primary-dark"><Download aria-hidden className="h-5 w-5" /> Télécharger</a>
        <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded border-2 border-line px-4 font-bold text-ink-2 hover:border-primary hover:text-primary"><ExternalLink aria-hidden className="h-5 w-5" /> Ouvrir en grand<span className="sr-only"> (nouvel onglet)</span></a>
        {total > 1 && (
          <div className="order-first flex w-full items-center justify-between sm:order-none sm:ml-auto sm:w-auto">
            <button type="button" aria-label="Page précédente" disabled={page <= 1} onClick={() => aller(page - 1)} className={DESSOUS}><ChevronLeft aria-hidden className="h-6 w-6" /></button>
            <p aria-live="polite" className="text-sm font-bold text-ink-2">Page {page} sur {total}</p>
            <button type="button" aria-label="Page suivante" disabled={page >= total} onClick={() => aller(page + 1)} className={DESSOUS}><ChevronRight aria-hidden className="h-6 w-6" /></button>
          </div>
        )}
      </div>
    </section>
  );
}
