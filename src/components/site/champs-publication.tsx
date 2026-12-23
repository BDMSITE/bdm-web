import type { ContentType } from "@prisma/client";
import { DATE_RETRAIT } from "@/lib/publier-schema";

/* Champs facultatifs d'une publication, communs au dépôt et à la modification côté membre :
   les mêmes que dans l'administration. */

export type ValeursEnPlus = { salary: string; applyUrl: string; ticketUrl: string; phone: string; hours: string; expiresAt: string };

const facultatif = <span className="font-normal text-muted">(facultatif)</span>;

export function ChampsEnPlus({ type, values, invalid, inputClass }: { type: ContentType; values?: ValeursEnPlus; invalid: (champ: string) => true | undefined; inputClass: string }) {
  const emploi = type === "JOB" || type === "INTERNSHIP";
  const retrait = DATE_RETRAIT.has(type);
  if (!emploi && !retrait && type !== "EVENT" && type !== "PLACE") return null;
  const champ = (nom: keyof ValeursEnPlus) => ({ id: nom, name: nom, defaultValue: values?.[nom] ?? "", "aria-invalid": invalid(nom), className: inputClass });
  return (
    <div className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
      {emploi && (
        <>
          <div>
            <label htmlFor="salary" className="mb-1 block text-sm font-bold">Rémunération {facultatif}</label>
            <input {...champ("salary")} maxLength={80} placeholder="Ex. : 350 000 FCFA / mois" />
          </div>
          <div>
            <label htmlFor="applyUrl" className="mb-1 block text-sm font-bold">Candidature sur votre site {facultatif}</label>
            <input {...champ("applyUrl")} type="url" maxLength={300} placeholder="https://" />
            <p className="mt-1 text-xs text-muted">Laissez vide pour recevoir les candidatures par le formulaire du site.</p>
          </div>
        </>
      )}
      {type === "EVENT" && (
        <div>
          <label htmlFor="ticketUrl" className="mb-1 block text-sm font-bold">Lien de la billetterie ou d&apos;inscription {facultatif}</label>
          <input {...champ("ticketUrl")} type="url" maxLength={500} placeholder="https://" />
        </div>
      )}
      {type === "PLACE" && (
        <>
          <div>
            <label htmlFor="phone" className="mb-1 block text-sm font-bold">Téléphone de l&apos;établissement {facultatif}</label>
            <input {...champ("phone")} type="tel" maxLength={40} placeholder="Ex. : +229 01 00 00 00 00" />
          </div>
          <div>
            <label htmlFor="hours" className="mb-1 block text-sm font-bold">Horaires {facultatif}</label>
            <input {...champ("hours")} maxLength={200} placeholder="Ex. : du lundi au samedi, 9 h - 19 h" />
          </div>
        </>
      )}
      {retrait && (
        <div>
          <label htmlFor="expiresAt" className="mb-1 block text-sm font-bold">{emploi ? "Dernier jour pour postuler" : "Visible jusqu'au"} {facultatif}</label>
          <input {...champ("expiresAt")} type="date" />
          <p className="mt-1 text-xs text-muted">La publication quitte le site toute seule à la fin de cette journée.</p>
        </div>
      )}
    </div>
  );
}
