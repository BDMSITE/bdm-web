"use client";

import { useActionState, useState } from "react";
import { PenLine, Briefcase, GraduationCap, CalendarDays, MapPin, Megaphone, HeartHandshake } from "lucide-react";
import { publishAction, type PublishState } from "@/lib/actions/publier";
import { TimezoneSelect } from "@/components/site/timezone-select";
import { LieuFields } from "@/components/site/lieu-fields";
import { HELP_CATEGORIES } from "@/lib/entraide";
import { ChampFichier } from "@/components/site/champ-fichier";
import { ChampDocument } from "@/components/site/champ-document";
import { ChampCredit } from "@/components/site/champ-credit";
import { ChampsEnPlus } from "@/components/site/champs-publication";

/* Formulaire du guichet « Publier » : type, champs communs, champs selon le type.
   Le contenu est en ligne dès l'envoi ; l'équipe peut le supprimer ensuite. */

const TYPES = [
  { value: "MEMBER_ARTICLE", icon: PenLine, t: "Un article", d: "Votre parcours, un portrait, une actualité de votre communauté." },
  { value: "JOB", icon: Briefcase, t: "Une offre d'emploi", d: "CDI, CDD, mission, freelance." },
  { value: "INTERNSHIP", icon: GraduationCap, t: "Un stage / volontariat", d: "Stage, alternance, volontariat." },
  { value: "EVENT", icon: CalendarDays, t: "Un événement", d: "Conférence, soirée, concert, rencontre." },
  { value: "PLACE", icon: MapPin, t: "Une bonne adresse", d: "Restaurant, commerce, service béninois près de chez vous." },
  { value: "CLASSIFIED", icon: Megaphone, t: "Une petite annonce", d: "Logement, covoiturage, services, bonnes affaires." },
  { value: "HELP_REQUEST", icon: HeartHandshake, t: "Entraide : chercher / trouver", d: "J'ai besoin d'aide, ou je peux aider : hébergement, traduction, démarches, santé…" },
] as const;

const HELP_KINDS = [
  { value: "NEED", label: "J'ai besoin d'aide", d: "Les volontaires de votre ville sont prévenus." },
  { value: "OFFER", label: "Je peux aider", d: "Votre offre reste visible dans la rubrique Entraide." },
] as const;

type PublishType = (typeof TYPES)[number]["value"];

const INPUT = "w-full rounded border border-line bg-paper px-3.5 py-2.5 text-base focus:border-primary focus:outline-none aria-[invalid=true]:border-danger";

export function PublierForm({ typeInitial }: { typeInitial?: string }) {
  const [state, action, pending] = useActionState<PublishState, FormData>(publishAction, {});
  const [type, setType] = useState<PublishType>(TYPES.find((t) => t.value === typeInitial)?.value ?? "MEMBER_ARTICLE");
  const invalid = (champ: string) => (state.champ === champ ? true : undefined);

  const isJob = type === "JOB" || type === "INTERNSHIP";

  return (
    <form action={action} noValidate>
      <h2 className="section-title mb-5 text-2xl">
        1. Que voulez-vous <em>publier ?</em>
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {TYPES.map((t) => (
          <label key={t.value} className="cursor-pointer">
            <input
              type="radio"
              name="type"
              value={t.value}
              checked={type === t.value}
              onChange={() => setType(t.value)}
              className="peer sr-only"
            />
            <span className="flex h-full flex-col border border-line p-4 text-left hover:border-primary peer-checked:border-2 peer-checked:border-primary peer-checked:bg-primary-faint peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
              <t.icon aria-hidden className="h-7 w-7 text-primary" strokeWidth={2.2} />
              <span className="mt-2 block font-bold">{t.t}</span>
              <span className="mt-1 block text-sm text-ink-2">{t.d}</span>
            </span>
          </label>
        ))}
      </div>

      <h2 className="section-title mb-5 mt-10 text-2xl">
        2. Votre <em>contenu</em>
      </h2>
      <div className="space-y-5 border border-line p-5">
        {state.error && (
          <p role="alert" className="rounded border border-danger bg-danger-light px-3 py-2.5 text-sm text-danger">
            {state.error}
          </p>
        )}

        <div>
          <label htmlFor="title" className="mb-1 block text-sm font-bold">Titre *</label>
          <input id="title" name="title" required maxLength={160} aria-invalid={invalid("title")} className={INPUT} />
        </div>

        <div>
          <label htmlFor="excerpt" className="mb-1 block text-sm font-bold">Chapô <span className="font-normal text-muted">(résumé en une ou deux phrases)</span></label>
          <input id="excerpt" name="excerpt" maxLength={400} aria-invalid={invalid("excerpt")} className={INPUT} />
        </div>

        <div>
          <label htmlFor="cover" className="mb-1 block text-sm font-bold">Photo ou visuel <span className="font-normal text-muted">(facultatif)</span></label>
          <ChampFichier id="cover" name="cover" accept="image/jpeg,image/png,image/webp" maxMo={3} formats="JPG, PNG ou WebP" aria-invalid={invalid("cover")} />
          <p className="mt-1 text-xs text-muted">JPG, PNG ou WebP. Une photo trop lourde est réduite automatiquement. Une annonce ou un événement illustré est bien plus lu.</p>
        </div>

        <ChampCredit champ={state.champ} inputClass={INPUT} />

        <ChampDocument invalide={invalid("document")} inputClass={INPUT} />

        <div>
          <label htmlFor="body" className="mb-1 block text-sm font-bold">Texte *</label>
          <textarea id="body" name="body" rows={8} required aria-invalid={invalid("body")} className={INPUT} />
          <p className="mt-1 text-xs text-muted">Laissez une ligne vide entre deux paragraphes. Pour du gras : **mot**. Pour une liste : un tiret en début de ligne. Pas de coordonnées personnelles dans le texte : le contact passe par le formulaire relais du site.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <LieuFields required countryInvalid={invalid("country")} cityInvalid={invalid("city")} cityHint="La ville apparaît sur votre publication et sert aux recherches et aux alertes." inputClass={INPUT} />
        </div>

        <div>
          <label htmlFor="keywords" className="mb-1 block text-sm font-bold">Mots-clés <span className="font-normal text-muted">(séparés par des virgules)</span></label>
          <input id="keywords" name="keywords" placeholder="Ex. : informatique, Cotonou, retour au pays" maxLength={500} className={INPUT} />
          <p className="mt-1 text-xs text-muted">Les mots-clés déclenchent les alertes e-mail des membres abonnés.</p>
        </div>

        {isJob && (
          <div className="border-t border-line pt-5">
            <label htmlFor="contractType" className="mb-1 block text-sm font-bold">Type de contrat *</label>
            <select id="contractType" name="contractType" aria-invalid={invalid("contractType")} className={`${INPUT} sm:w-1/2`}>
              {(type === "JOB" ? ["CDI", "CDD", "Mission", "Freelance"] : ["Stage", "Alternance", "Volontariat"]).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">Les candidatures arrivent dans votre espace, votre adresse e-mail reste cachée.</p>
          </div>
        )}

        {type === "EVENT" && (
          <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="startsAt" className="mb-1 block text-sm font-bold">Date et heure (heure du lieu) *</label>
              <input id="startsAt" name="startsAt" type="datetime-local" aria-invalid={invalid("startsAt")} className={INPUT} />
            </div>
            <div>
              <label htmlFor="endsAt" className="mb-1 block text-sm font-bold">Fin <span className="font-normal text-muted">(facultatif)</span></label>
              <input id="endsAt" name="endsAt" type="datetime-local" aria-invalid={invalid("endsAt")} className={INPUT} />
              <p className="mt-1 text-xs text-muted">Horaire inconnu ? Mettez 00:00 au début et 23:59 à la fin : seul le jour s&apos;affichera.</p>
            </div>
            <div>
              <label htmlFor="timezone" className="mb-1 block text-sm font-bold">Fuseau horaire du lieu</label>
              <TimezoneSelect className={INPUT} />
              <p className="mt-1 text-xs text-muted">Préréglé sur votre fuseau. Le site affiche aussi l&apos;heure de Cotonou.</p>
            </div>
            <div>
              <label htmlFor="category" className="mb-1 block text-sm font-bold">Catégorie</label>
              <select id="category" name="category" className={INPUT}>
                {["Conférence", "Soirée", "Concert", "Rencontre", "Formation", "Sport", "Religieux", "Autre"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="venue" className="mb-1 block text-sm font-bold">Lieu</label>
              <input id="venue" name="venue" placeholder="Salle, adresse…" aria-invalid={invalid("venue")} className={INPUT} />
            </div>
            <label className="flex items-center gap-2.5 self-end pb-2 text-sm">
              <input type="checkbox" name="isOnline" className="h-4 w-4 accent-primary" />
              Événement en ligne
            </label>
          </div>
        )}

        {type === "PLACE" && (
          <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="category" className="mb-1 block text-sm font-bold">Catégorie *</label>
              <select id="category" name="category" aria-invalid={invalid("category")} className={INPUT}>
                {["Restaurant", "Commerce", "Service", "Coiffure & beauté", "Association", "Lieu de culte", "Autre"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="address" className="mb-1 block text-sm font-bold">Adresse</label>
              <input id="address" name="address" autoComplete="street-address" className={INPUT} />
            </div>
          </div>
        )}

        {type === "CLASSIFIED" && (
          <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <div>
              <label htmlFor="category" className="mb-1 block text-sm font-bold">Catégorie *</label>
              <select id="category" name="category" aria-invalid={invalid("category")} className={INPUT}>
                {["Logement", "Colocation", "Covoiturage", "Services", "Bonnes affaires", "Auto-moto", "Autre"].map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="price" className="mb-1 block text-sm font-bold">Prix <span className="font-normal text-muted">(facultatif)</span></label>
              <input id="price" name="price" placeholder="Ex. : 350 € / mois" className={INPUT} />
            </div>
          </div>
        )}


        {type === "HELP_REQUEST" && (
          <div className="space-y-4 border-t border-line pt-5">
            <fieldset>
              <legend className="mb-2 block text-sm font-bold">Il s&apos;agit de… *</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {HELP_KINDS.map((k) => (
                  <label key={k.value} className="flex cursor-pointer items-start gap-3 border border-line p-3 text-sm has-[:checked]:border-2 has-[:checked]:border-primary has-[:checked]:bg-primary-faint">
                    <input type="radio" name="helpKind" value={k.value} defaultChecked={k.value === "NEED"} className="mt-0.5 h-4 w-4 accent-primary" />
                    <span><span className="block font-bold">{k.label}</span><span className="text-ink-2">{k.d}</span></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="helpCategory" className="mb-1 block text-sm font-bold">Catégorie *</label>
                <select id="helpCategory" name="helpCategory" aria-invalid={invalid("helpCategory")} className={INPUT}>
                  {HELP_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-2.5 self-end pb-2 text-sm">
                <input type="checkbox" name="urgent" className="h-4 w-4 accent-primary" />
                Demande urgente <span className="text-muted">(dans les prochains jours)</span>
              </label>
            </div>
            <p className="text-xs text-muted">À la publication d&apos;un besoin, les membres volontaires de votre ville sont prévenus par e-mail. Les réponses arrivent par le formulaire relais : votre adresse reste cachée.</p>
          </div>
        )}

        <ChampsEnPlus key={type} type={type} invalid={invalid} inputClass={INPUT} />

        <div className="flex flex-wrap items-center gap-4 border-t border-line pt-5">
          <button
            type="submit"
            disabled={pending}
            className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark disabled:opacity-60"
          >
            {pending ? "Envoi…" : "Publier maintenant"}
          </button>
          <span className="text-sm text-ink-2">Votre contenu est visible sur le site aussitôt. L&apos;équipe peut supprimer ce qui ne respecte pas les règles.</span>
        </div>
      </div>
    </form>
  );
}
