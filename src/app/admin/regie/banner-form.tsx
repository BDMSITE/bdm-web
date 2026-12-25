"use client";

import { Liste } from "@/components/site/liste";
import { jourInput } from "@/lib/temps";
import { useActionState, useState } from "react";
import type { Banner } from "@prisma/client";
import { createBannerAction, updateBannerAction, type RegieState } from "@/lib/actions/regie";
import { RUBRIQUES_PUB, SLOTS } from "@/lib/pub-slots";
import { ChampFichier } from "@/components/site/champ-fichier";

/* Formulaire de campagne (création / édition). Deux modèles par emplacement :
   « image » (visuel fourni, aux dimensions de l'emplacement) ou « carte »
   (logo + accroche + couleur, générée par le site, toujours nette). */

const INPUT = "w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none aria-[invalid=true]:border-danger";
const LABEL = "mb-1 block text-sm font-bold";
const STATUTS = [["DRAFT", "Brouillon"], ["IN_MODERATION", "À valider"], ["PUBLISHED", "En diffusion"], ["REJECTED", "Refusée"], ["ARCHIVED", "Archivée"]] as const;

const iso = (d: Date | null | undefined) => jourInput(d ? new Date(d) : null);

export function BannerForm({ banner }: { banner?: Banner }) {
  const [state, action, pending] = useActionState<RegieState, FormData>(banner ? updateBannerAction : createBannerAction, {});
  const [kind, setKind] = useState<"IMAGE" | "CARD">(banner?.kind ?? "CARD");
  const [slot, setSlot] = useState(banner?.slot ?? "SIDE");
  const invalid = (c: string) => (state.champ === c ? true : undefined);
  const spec = SLOTS.find((s) => s.code === slot)!;
  const voyage = slot === "VOYAGE";

  return (
    <form action={action} className="space-y-6">
      {banner && <input type="hidden" name="id" value={banner.id} />}
      {state.error && <p role="alert" className="rounded-xl border border-danger bg-danger-light px-3 py-2.5 text-sm text-danger">{state.error}</p>}
      {state.ok && <p role="status" className="rounded-xl border border-primary bg-primary-faint px-3 py-2.5 text-sm text-primary-dark">{state.message}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="title" className={LABEL}>Nom de la campagne *</label>
          <input id="title" name="title" required defaultValue={banner?.title} aria-invalid={invalid("title")} className={INPUT} placeholder="Ex. Wanilo Studio — automne 2026" />
        </div>
        <div>
          <label htmlFor="advertiser" className={LABEL}>Annonceur affiché *</label>
          <input id="advertiser" name="advertiser" required defaultValue={banner?.advertiser} aria-invalid={invalid("advertiser")} className={INPUT} />
        </div>
        <div>
          <label htmlFor="slot" className={LABEL}>Emplacement *</label>
          <Liste id="slot" name="slot" value={slot} onChange={(e) => { const s = e.target.value as typeof slot; setSlot(s); if (s === "VOYAGE") setKind("CARD"); }} className={INPUT}>
            {SLOTS.map((s) => <option key={s.code} value={s.code}>{s.label} — {s.desktop.w}×{s.desktop.h}</option>)}
          </Liste>
          <p className="mt-1 text-xs text-muted">{spec.where} Mobile : {spec.mobile.w}×{spec.mobile.h}.</p>
        </div>
        <div>
          <label htmlFor="link" className={LABEL}>Lien de destination *</label>
          <input id="link" name="link" type="url" required defaultValue={banner?.link} aria-invalid={invalid("link")} className={INPUT} placeholder="https://" />
        </div>
      </div>

      {voyage && (
        <fieldset className="grid gap-4 border border-line p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-bold">Étape du voyage</legend>
          <div>
            <label htmlFor="place" className={LABEL}>Nom de l&apos;étape *</label>
            <input id="place" name="place" required maxLength={20} defaultValue={banner?.place ?? ""} aria-invalid={invalid("place")} className={INPUT} placeholder="Ex. Visiter Ouidah" />
            <p className="mt-1 text-xs text-muted">Ce que l&apos;on fait à cette étape, en commençant par un verbe : « Visiter Ouidah ».</p>
          </div>
          <div>
            <label htmlFor="rank" className={LABEL}>Ordre sur la route</label>
            <input id="rank" name="rank" type="number" min={1} max={20} defaultValue={banner?.rank ?? ""} aria-invalid={invalid("rank")} className={INPUT} placeholder="1 = première étape" />
            <p className="mt-1 text-xs text-muted">Vide : à la fin. Huit étapes au plus s&apos;affichent, et il en faut au moins deux.</p>
          </div>
        </fieldset>
      )}

      <fieldset className="border border-line p-4">
        <legend className="px-1 text-sm font-bold">Modèle</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2"><input type="radio" name="kind" value="CARD" checked={kind === "CARD"} onChange={() => setKind("CARD")} className="accent-primary" /> Carte générée (logo + accroche + couleur)</label>
          {!voyage && <label className="flex items-center gap-2"><input type="radio" name="kind" value="IMAGE" checked={kind === "IMAGE"} onChange={() => setKind("IMAGE")} className="accent-primary" /> Visuel fourni ({spec.desktop.w}×{spec.desktop.h})</label>}
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="imageFile" className={LABEL}>{kind === "CARD" ? "Logo (PNG/SVG fond transparent)" : `Visuel bureau ${spec.desktop.w}×${spec.desktop.h}`}</label>
            <ChampFichier id="imageFile" name="imageFile" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" maxMo={1.5} formats="PNG, JPG, WebP, GIF ou SVG" />
            <input name="image" aria-label="Adresse de l'image en ligne" type="text" inputMode="url" defaultValue={banner?.image ?? ""} aria-invalid={invalid("image")} className={`${INPUT} mt-2`} placeholder="…ou adresse de l'image en ligne (https://)" />
            {banner?.image && <p className="mt-1 truncate text-xs text-muted">Actuel : {banner.image}</p>}
          </div>
          {kind === "IMAGE" ? (
            <div>
              <label htmlFor="imageMobileFile" className={LABEL}>Visuel mobile {spec.mobile.w}×{spec.mobile.h} (facultatif)</label>
              <ChampFichier id="imageMobileFile" name="imageMobileFile" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" maxMo={1.5} formats="PNG, JPG, WebP, GIF ou SVG" />
              <input name="imageMobile" aria-label="Adresse de l'image mobile en ligne" type="text" inputMode="url" defaultValue={banner?.imageMobile ?? ""} className={`${INPUT} mt-2`} placeholder="…ou adresse de l'image mobile" />
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="headline" className={LABEL}>Titre de la carte</label>
                <input id="headline" name="headline" defaultValue={banner?.headline ?? ""} maxLength={80} className={INPUT} placeholder={voyage ? "Ex. Marchez dans la cour des rois" : "Ex. Cotonou vous *manque* ?"} />
                <p className="mt-1 text-xs text-muted">{voyage ? "La phrase sous le nom de l'étape." : "Un mot entre étoiles, *comme ceci*, s'affiche en jaune manuscrit."} Vide : le nom de l&apos;annonceur.</p>
              </div>
              <div>
                <label htmlFor="tagline" className={LABEL}>Accroche</label>
                <input id="tagline" name="tagline" defaultValue={banner?.tagline ?? ""} maxLength={160} className={INPUT} placeholder="Une phrase courte" />
              </div>
              <div>
                <label htmlFor="cta" className={LABEL}>Texte du bouton</label>
                <input id="cta" name="cta" defaultValue={banner?.cta ?? ""} maxLength={30} className={INPUT} placeholder="Découvrir" />
              </div>
              <div>
                <label htmlFor="photoFile" className={LABEL}>Photo (facultative)</label>
                <ChampFichier id="photoFile" name="photoFile" accept="image/png,image/jpeg,image/webp" maxMo={1.5} formats="JPG, PNG ou WebP" />
                <input name="photo" aria-label="Adresse de la photo en ligne" type="text" inputMode="url" defaultValue={banner?.photo ?? ""} className={`${INPUT} mt-2`} placeholder="…ou adresse d'une photo en ligne" />
                <p className="mt-1 text-xs text-muted">Affichée entière, sans texte dessus. Sans photo, le logo prend sa place en grand.</p>
              </div>
              <div>
                <label htmlFor="photoCredit" className={LABEL}>Crédit de la photo (facultatif)</label>
                <input id="photoCredit" name="photoCredit" defaultValue={banner?.photoCredit ?? ""} maxLength={200} className={INPUT} placeholder="Ex. Awa Dossou, CC BY-SA 4.0" />
                <input name="photoSource" aria-label="Page d'origine de la photo" type="url" defaultValue={banner?.photoSource ?? ""} aria-invalid={invalid("photoSource")} maxLength={500} className={`${INPUT} mt-2`} placeholder="Page d'origine de la photo (https://)" />
                <p className="mt-1 text-xs text-muted">Pour une photo trouvée sur Internet : le nom s&apos;affiche dans les mentions légales.</p>
              </div>
              <div className={voyage ? "hidden" : "flex gap-4"}>
                <label className="flex items-center gap-2 text-sm font-bold">Fond <input name="bg" type="color" defaultValue={banner?.bg ?? "#0b3d2e"} className="h-8 w-12 cursor-pointer border border-line" /></label>
                <label className="flex items-center gap-2 text-sm font-bold">Texte <input name="fg" type="color" defaultValue={banner?.fg ?? "#ffffff"} className="h-8 w-12 cursor-pointer border border-line" /></label>
              </div>
            </div>
          )}
        </div>
        <div className="mt-4">
          <label htmlFor="alt" className={LABEL}>Texte alternatif * <span className="font-normal text-muted">(lu par les lecteurs d&apos;écran)</span></label>
          <input id="alt" name="alt" required defaultValue={banner?.alt} aria-invalid={invalid("alt")} className={INPUT} placeholder="Ex. Wanilo Studio, studio podcast et vidéo à Cotonou" />
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-4">
        <div>
          <label htmlFor="startsAt" className={LABEL}>Début *</label>
          <input id="startsAt" name="startsAt" type="date" required defaultValue={iso(banner?.startsAt) || iso(new Date())} aria-invalid={invalid("startsAt")} className={INPUT} />
        </div>
        <div>
          <label htmlFor="endsAt" className={LABEL}>Fin <span className="font-normal text-muted">(vide = sans fin)</span></label>
          <input id="endsAt" name="endsAt" type="date" defaultValue={iso(banner?.endsAt)} aria-invalid={invalid("endsAt")} className={INPUT} />
        </div>
        <div className={voyage ? "hidden" : undefined}>
          <label htmlFor="weight" className={LABEL}>Poids de rotation (1-10)</label>
          <input id="weight" name="weight" type="number" min={1} max={10} defaultValue={banner?.weight ?? 1} className={INPUT} />
        </div>
        <div>
          <label htmlFor="status" className={LABEL}>Statut</label>
          <Liste id="status" name="status" defaultValue={banner?.status ?? "DRAFT"} className={INPUT}>
            {STATUTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Liste>
        </div>
      </div>

      <details className="border border-line p-4 text-sm">
        <summary className="cursor-pointer font-bold">Ciblage et campagne maison</summary>
        {RUBRIQUES_PUB[slot].length > 0 ? (
          <fieldset className="mt-3">
            <legend className="font-bold">Rubriques où l&apos;afficher <span className="font-normal text-muted">(rien de coché = toutes)</span></legend>
            <div className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {RUBRIQUES_PUB[slot].map((x) => (
                <label key={x.code} className="flex min-h-8 items-center gap-2">
                  <input type="checkbox" name="sections" value={x.code} defaultChecked={banner?.sections.includes(x.code)} className="h-4 w-4 accent-primary" /> {x.label}
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="mt-3 text-ink-2">Cet emplacement ne se limite pas à une rubrique.</p>
        )}
        <label className="mt-3 flex items-start gap-2">
          <input type="checkbox" name="house" defaultChecked={banner?.house ?? false} className="mt-0.5 accent-primary" />
          <span><strong>Campagne maison</strong> : diffusée seulement quand aucune campagne vendue n&apos;est active sur l&apos;emplacement (sites du groupe, promotion interne).</span>
        </label>
      </details>

      <div className="flex gap-3 border-t border-line pt-4">
        <button type="submit" disabled={pending} className="rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-white hover:bg-primary-dark disabled:opacity-60">
          {pending ? "Enregistrement…" : banner ? "Enregistrer" : "Créer la campagne"}
        </button>
      </div>
    </form>
  );
}

export function NewBannerPanel() {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="whitespace-nowrap rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dark">
        Nouvelle campagne
      </button>
    );
  }
  return (
    <div data-panneau className="w-full space-y-4 rounded-2xl bg-paper p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold">Nouvelle campagne</h2>
        <button type="button" onClick={() => setOpen(false)} className="min-h-10 rounded-xl px-3 text-sm font-bold text-ink-2 hover:bg-paper-2 hover:text-ink">Fermer</button>
      </div>
      <BannerForm />
    </div>
  );
}
