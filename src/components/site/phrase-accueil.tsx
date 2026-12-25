"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import type { EnvieAccueil } from "@/lib/content";

/* Sous les photos de l'accueil : la réponse à « Qu'est-ce qui vous manque du pays ? », en une
   phrase à compléter. Deux vraies listes déroulantes, posées sur le texte, mènent à la bonne
   rubrique du bon pays. Le nombre affiché est celui du site ; à zéro, on propose de commencer. */

type Lieu = { pays: string; en: string };

const BOUTON = "inline-flex min-h-12 items-center justify-center gap-2 rounded px-6 font-bold transition-colors";

function Trou({ label, texte, valeur, onChange, children }: { label: string; texte: string; valeur: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <span className="relative inline-block max-w-full rounded border-b-[3px] border-dashed border-accent/60 text-accent has-[select:focus-visible]:outline-3 has-[select:focus-visible]:outline-offset-4 has-[select:focus-visible]:outline-accent hover:border-accent">
      <span aria-hidden className="font-script text-[1.22em] font-bold leading-[0.95] tracking-normal">
        {texte}<ChevronDown className="ml-1 inline h-[0.55em] w-[0.55em] align-middle" strokeWidth={3} />
      </span>
      <select aria-label={label} value={valeur} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-base text-ink opacity-0">
        {children}
      </select>
    </span>
  );
}

export function PhraseAccueil({ envies, lieux, membre }: { envies: EnvieAccueil[]; lieux: Lieu[]; membre: boolean }) {
  const [cle, setCle] = useState(envies[0].cle);
  const [pays, setPays] = useState(lieux[0]?.pays ?? "");
  const envie = envies.find((e) => e.cle === cle) ?? envies[0];
  const lieu = lieux.find((l) => l.pays === pays);
  const n = pays ? (envie.parPays[pays] ?? 0) : envie.total;
  const nombre = (k: number) => `${k} ${k > 1 ? envie.noms : envie.nom}`;
  const href = pays ? `${envie.href}?pays=${encodeURIComponent(pays)}` : envie.href;

  return (
    <div className="relative overflow-hidden">
      <div aria-hidden className="wax-bg-soft absolute inset-0 [mask-image:linear-gradient(90deg,transparent_35%,#000)]" />
      <div className="relative px-5 py-10 sm:px-10 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-x-12 lg:py-14">
        <p className="font-display text-[clamp(1.9rem,8vw,3.6rem)] font-extrabold leading-[1.22] tracking-tight lg:text-[clamp(2.6rem,4vw,3.8rem)]">
          Je vis{" "}
          <Trou label="Où vivez-vous ?" texte={lieu?.en ?? "loin du pays"} valeur={pays} onChange={setPays}>
            {lieux.map((l) => <option key={l.pays} value={l.pays}>{l.en}</option>)}
            <option value="">ailleurs, loin du pays</option>
          </Trou>
          , <br />
          il me manque{" "}
          <Trou label="Qu'est-ce qui vous manque ?" texte={envie.texte} valeur={cle} onChange={(v) => setCle(v as EnvieAccueil["cle"])}>
            {envies.map((e) => <option key={e.cle} value={e.cle}>{e.texte}</option>)}
          </Trou>
          .
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 lg:mt-0 lg:max-w-80 lg:flex-col lg:items-end lg:text-right" aria-live="polite">
          {n > 0 && <span key={`${cle}-${pays}`} aria-hidden className="chiffre-phrase hidden font-display text-[7.5rem] font-extrabold leading-[0.85] tracking-tighter text-accent lg:block">{n}</span>}
          {n > 0 ? (
            <Link href={href} className={`${BOUTON} bg-accent text-ink hover:bg-accent-dark`}>
              Voir {n > 1 ? "les " : ""}{nombre(n)} <ArrowRight aria-hidden className="h-5 w-5" />
            </Link>
          ) : (
            <>
              <Link href={envie.ajouter} className={`${BOUTON} bg-accent text-ink hover:bg-accent-dark`}>{envie.action}</Link>
              <span>
                Rien encore {lieu?.en ?? "ici"}{envie.cle === "travail" ? " : recevez les offres dès leur parution." : " : soyez le premier."}
                {envie.total > 0 && <> <Link href={envie.href} className="font-bold underline decoration-2 underline-offset-4 hover:text-accent">Voir {nombre(envie.total)} ailleurs</Link></>}
              </span>
            </>
          )}
        </div>

        <p className="mt-8 text-white/85 lg:col-span-2">
          Béninois du Monde, le réseau des Béninois, où qu’ils vivent.
          {!membre && <> <Link href="/inscription" className="py-3 font-bold text-white underline decoration-accent decoration-2 underline-offset-4 hover:text-accent">Rejoindre le réseau</Link></>}
        </p>
      </div>
    </div>
  );
}
