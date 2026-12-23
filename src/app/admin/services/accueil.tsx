import Link from "next/link";
import { db } from "@/lib/db";
import { setHostingStatusAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { MotifDialog } from "@/components/admin/motif-dialog";
import { HOSTING_KIND_LABEL, HOSTING_AUDIENCE_LABEL, hostingAudience } from "@/lib/competences";
import { Card, Badge, TableShell, Th, Td, EmptyState, ContentStatusBadge, fmtDate } from "@/components/admin/ui";

/* Accueil & hébergement : fiches des membres, relecture (publier / refuser / archiver). */

export async function AccueilAdminCard() {
  const fiches = await db.hostingOffer.findMany({
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    take: 300,
    include: { profile: { select: { slug: true, displayName: true } } },
  });
  const aRelire = fiches.filter((f) => f.status === "IN_MODERATION").length;
  return (
    <Card title={`Offres d'hébergement (${fiches.length}${aRelire ? ` · ${aRelire} à valider` : ""})`}>
      {fiches.length === 0 ? (
        <EmptyState title="Aucune offre d'hébergement pour l'instant.">Les membres qui peuvent loger ou accueillir quelqu&apos;un le proposent depuis leur espace.</EmptyState>
      ) : (
        <TableShell head={<><Th>Hôte</Th><Th>Accueil</Th><Th>Public</Th><Th>Lieu</Th><Th>Conditions</Th><Th>État</Th><Th>Actions</Th></>}>
          {fiches.map((f) => (
            <tr key={f.id} className="hover:bg-primary-faint/60 align-top">
              <Td className="font-semibold"><Link href={`/communaute/membres/${f.profile.slug}`} className="hover:underline">{f.profile.displayName}</Link><br /><span className="text-xs font-normal text-muted">{fmtDate(f.updatedAt)}</span></Td>
              <Td>{HOSTING_KIND_LABEL[f.kind]}{f.capacity ? ` · ${f.capacity} pers.` : ""}{f.duration ? <><br /><span className="text-xs text-muted">{f.duration}</span></> : null}</Td>
              <Td>{hostingAudience(f.audience).map((a) => <Badge key={a} tone="gray">{HOSTING_AUDIENCE_LABEL[a]}</Badge>)}</Td>
              <Td className="text-ink-2">{f.city}, {f.country}</Td>
              <Td className="max-w-xs whitespace-pre-line text-xs text-ink-2">{f.conditions}</Td>
              <Td><ContentStatusBadge status={f.status} /></Td>
              <Td>
                <div className="flex flex-wrap gap-1.5">
                  {f.status !== "PUBLISHED" && <ActionButton action={setHostingStatusAction} fields={{ id: f.id, decision: "publish" }} label="Publier" tone="primary" />}
                  {f.status === "IN_MODERATION" && <MotifDialog action={setHostingStatusAction} fields={{ id: f.id, decision: "reject" }} label="Refuser" titre={`Refuser l'offre de ${f.profile.displayName} ?`} aide="Cette personne reçoit un e-mail avec votre message et peut corriger son offre." placeholder="Exemple : précisez le nombre de nuits et les conditions." bouton="Refuser" />}
                  {f.status === "PUBLISHED" && <MotifDialog action={setHostingStatusAction} fields={{ id: f.id, decision: "archive" }} label="Retirer" titre={`Retirer l'offre de ${f.profile.displayName} ?`} aide="Cette personne reçoit un e-mail avec votre message. Vous pourrez remettre l'offre en ligne." bouton="Retirer" />}
                </div>
              </Td>
            </tr>
          ))}
        </TableShell>
      )}
    </Card>
  );
}
