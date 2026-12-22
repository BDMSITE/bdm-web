"use client";

import { useEffect, useRef, useState } from "react";

/* Champ « choisir un fichier ». Le serveur refuse les envois trop lourds sans pouvoir
   l'expliquer : le contrôle se fait donc ici, avant l'envoi. Une photo de téléphone
   (4 à 8 Mo) est réduite automatiquement ; un fichier refusé est retiré du champ et la
   raison s'affiche dessous. */

const MO = 1024 * 1024;
/* Total accepté par envoi (next.config.ts : 4 Mo), avec de la marge pour les textes. */
const TOTAL_MAX = 3.8 * MO;
const COTE_MAX = 2000;

const mo = (n: number) => `${(n / MO).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;

async function reduire(file: File, maxi: number): Promise<File | null> {
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" });
    for (const [cote, qualite] of [[COTE_MAX, 0.85], [1600, 0.8], [1200, 0.75]] as const) {
      const r = Math.min(1, cote / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * r);
      c.height = Math.round(img.height * r);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      /* Un PNG peut être transparent : WebP garde la transparence, JPEG non. */
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, file.type === "image/jpeg" ? "image/jpeg" : "image/webp", qualite));
      if (blob && blob.size <= maxi) {
        const ext = blob.type === "image/jpeg" ? "jpg" : blob.type === "image/webp" ? "webp" : "png";
        return new File([blob], file.name.replace(/\.[^.]*$/, "") + "." + ext, { type: blob.type });
      }
    }
  } catch { /* image illisible par le navigateur : traitée comme trop lourde */ }
  return null;
}

type Props = Omit<React.ComponentProps<"input">, "type" | "onChange"> & {
  name: string;
  accept: string;
  /** Taille maximale acceptée par le serveur, en Mo. */
  maxMo: number;
  /** Formats en clair, pour le message : « JPG, PNG ou WebP ». */
  formats: string;
};

export function ChampFichier({ maxMo, formats, className = "", ...props }: Props) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const champRef = useRef<HTMLInputElement>(null);

  /* Formulaire vidé après un envoi réussi : le message du fichier précédent s'efface aussi. */
  useEffect(() => {
    const form = champRef.current?.form;
    const vider = (e: Event) => { if (!e.defaultPrevented) { setErreur(null); setInfo(null); } };
    form?.addEventListener("reset", vider);
    return () => form?.removeEventListener("reset", vider);
  }, []);

  async function choisir(e: React.ChangeEvent<HTMLInputElement>) {
    const champ = e.currentTarget;
    const file = champ.files?.[0];
    setErreur(null);
    setInfo(null);
    if (!file) return;
    const refuser = (m: string) => { champ.value = ""; setErreur(m); };

    const types = props.accept.split(",").map((t) => t.trim().toLowerCase());
    if (!types.some((t) => (t.startsWith(".") ? file.name.toLowerCase().endsWith(t) : file.type === t))) {
      return refuser(`Ce fichier n'est pas accepté. Choisissez un fichier ${formats}.`);
    }

    const maxi = maxMo * MO;
    let taille = file.size;
    if (taille > maxi) {
      const reductible = /^image\/(jpeg|png|webp)$/.test(file.type);
      /* Pendant la réduction, l'envoi attend : sinon la photo d'origine partirait. */
      const envois = reductible ? [...(champ.form?.querySelectorAll<HTMLButtonElement>('button[type="submit"]:not(:disabled)') ?? [])] : [];
      if (reductible) setInfo("Réduction de la photo…");
      envois.forEach((b) => { b.disabled = true; });
      const petit = reductible ? await reduire(file, maxi) : null;
      envois.forEach((b) => { b.disabled = false; });
      setInfo(null);
      if (champ.files?.[0] !== file) return; // un autre fichier a été choisi entre-temps
      if (!petit) return refuser(`Ce fichier est trop lourd : ${mo(file.size)}, pour ${mo(maxi)} au maximum.`);
      const dt = new DataTransfer();
      dt.items.add(petit);
      champ.files = dt.files;
      taille = petit.size;
      setInfo(`Photo réduite automatiquement : ${mo(file.size)} → ${mo(petit.size)}.`);
    }

    const total = [...(champ.form?.querySelectorAll<HTMLInputElement>('input[type="file"]') ?? [])].reduce((s, c) => s + (c.files?.[0]?.size ?? 0), 0);
    if (total > TOTAL_MAX) { setInfo(null); refuser("Les fichiers choisis sont trop lourds ensemble : envoyez-les en deux fois."); }
  }

  return (
    <>
      <input
        {...props}
        ref={champRef}
        type="file"
        onChange={choisir}
        className={`block w-full text-sm file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-white hover:file:bg-primary-dark ${className}`}
      />
      {erreur && <p role="alert" className="mt-1 text-sm font-semibold text-danger">{erreur}</p>}
      {info && <p role="status" className="mt-1 text-sm text-primary-dark">{info}</p>}
    </>
  );
}
