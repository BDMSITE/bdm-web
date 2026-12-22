"use client";

import { NewContentPanel, type TypeOption } from "../contenus/content-form";

/* Services : panneau « Nouveau contenu » avec choix du type (adresse, événement,
   bon plan, annonce, mise en relation). */

const TYPES: TypeOption[] = [
  { value: "PLACE", label: "Bonne adresse" },
  { value: "EVENT", label: "Événement (agenda)" },
  { value: "DEAL", label: "Bon plan" },
  { value: "CLASSIFIED", label: "Petite annonce" },
  { value: "HELP_REQUEST", label: "Demande d'entraide" },
];

export function ServiceContentPanel({ type }: { type: TypeOption["value"] }) {
  return <NewContentPanel key={type} label="Ajouter" heading="Que voulez-vous ajouter ?" type={type} typeOptions={TYPES} />;
}
