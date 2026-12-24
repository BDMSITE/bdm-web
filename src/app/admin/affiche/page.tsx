import type { Metadata } from "next";
import { exigerEquipe } from "@/lib/equipe";
import { affiche, etatAffiche } from "@/lib/affiche";
import { debutDuJour, finDuJour, jourInput } from "@/lib/temps";
import { fmtDate } from "@/lib/dates";
import { removeAfficheAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { PageHead, Card, Badge, EmptyState } from "@/components/admin/ui";
import { AfficheForm } from "./form";

export const metadata: Metadata = { title: "Affiche d'accueil" };

/* Affiche d'accueil (lib/affiche.ts) : vœux ou grande annonce, vue par chaque visiteur à son arrivée. */

const ETAT = {
  "a-venir": { l: "Pas encore affichée", tone: "yellow" },
  "en-ligne": { l: "En ligne", tone: "green" },
  terminee: { l: "Terminée", tone: "gray" },
} as const;

export default async function AdminAffichePage() {
  await exigerEquipe();
  const a = await affiche();
  const etat = a && ETAT[etatAffiche(a)];
  const auj = jourInput(new Date());

  return (
    <>
      <PageHead title="Affiche d'accueil" desc="Des vœux ou une grande annonce, en image. Elle s'ouvre une seule fois pour chaque visiteur, quand il arrive sur l'accueil. Une seule affiche à la fois." />
      <div className="space-y-6">
        <Card title="Affiche actuelle" action={etat ? <Badge tone={etat.tone}>{etat.l}</Badge> : undefined}>
          {a ? (
            <div className="flex flex-wrap items-start gap-5 px-5 pb-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.image} alt={a.texte} className="max-h-80 w-auto max-w-full rounded-lg border border-line" />
              <div className="space-y-3">
                <p className="text-[0.9375rem]">Du <strong>{fmtDate(debutDuJour(a.debut))}</strong> au <strong>{fmtDate(finDuJour(a.fin))}</strong> compris.</p>
                <ActionButton action={removeAfficheAction} fields={{}} label="Retirer l'affiche" tone="danger" grand confirm="Retirer cette affiche du site ? L'image sera effacée." />
              </div>
            </div>
          ) : (
            <EmptyState title="Aucune affiche pour le moment.">Choisissez une image ci-dessous : elle accueillera les visiteurs.</EmptyState>
          )}
        </Card>
        <Card title={a ? "Modifier ou remplacer l'affiche" : "Nouvelle affiche"}>
          <AfficheForm image={a?.image} texte={a?.texte ?? ""} debut={a?.debut ?? auj} fin={a?.fin ?? ""} />
        </Card>
      </div>
    </>
  );
}
