import { exigerEquipe } from "@/lib/equipe";
import type { Metadata } from "next";
import { PageHead, StatCard, Card, Badge, EmptyState, TableShell, Th, Td } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { DU_FICHIER } from "@/lib/compte-prepare";
import { InviteForm } from "./invite-form";

export const metadata: Metadata = { title: "Invitations" };

/* Suivi des comptes importés (base Excel HCBE) et envoi des invitations par lots.
   L'import lui-même se fait par script : pnpm import:membres <fichier> --go */

export default async function AdminImportsPage() {
  await exigerEquipe();
  const [total, actives, invites, aInviter, aRelancer, derniers] = await Promise.all([
    db.user.count({ where: { importedFrom: DU_FICHIER } }),
    db.user.count({ where: { importedFrom: DU_FICHIER, status: "ACTIVE" } }),
    db.user.count({ where: { importedFrom: DU_FICHIER, status: "PENDING_EMAIL", invitedAt: { not: null } } }),
    db.user.count({ where: { importedFrom: DU_FICHIER, status: "PENDING_EMAIL", invitedAt: null } }),
    db.user.count({ where: { importedFrom: DU_FICHIER, status: "PENDING_EMAIL", invitedAt: { lt: new Date(new Date().getTime() - 7 * 864e5) } } }),
    db.user.findMany({
      where: { importedFrom: DU_FICHIER },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 50,
      select: { id: true, email: true, status: true, invitedAt: true, importedFrom: true, profile: { select: { displayName: true, city: true, country: true } } },
    }),
  ]);
  const fmt = (d: Date | null) => (d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "—");

  return (
    <>
      <PageHead
        title="Invitations"
        desc="Les personnes de l'ancien fichier du HCBE. Chacune reçoit un e-mail ; en cliquant, elle active son compte."
      >
        <InviteForm aInviter={aInviter} aRelancer={aRelancer} />
      </PageHead>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Dans le fichier" value={String(total)} />
        <StatCard label="Ont activé leur compte" value={String(actives)} hint={total ? `${Math.round((actives / total) * 100)} % du fichier` : undefined} />
        <StatCard label="Invités, sans réponse" value={String(invites)} hint={aRelancer ? `dont ${aRelancer} à relancer (plus de 7 jours)` : "à relancer après 7 jours"} />
        <StatCard label="À inviter" value={String(aInviter)} tone={aInviter ? "warn" : "default"} />
      </div>

      <div className="mt-6">
        <Card title={total > derniers.length ? `Personnes du fichier (${derniers.length} sur ${total})` : "Personnes du fichier"}>
          {derniers.length === 0 ? (
            <EmptyState title="Aucun fichier chargé.">Pour ajouter une liste de membres (Excel), demandez à votre développeur.</EmptyState>
          ) : (
            <TableShell head={<><Th>Membre</Th><Th>E-mail</Th><Th>Lieu</Th><Th>Invité le</Th><Th>État</Th></>}>
              {derniers.map((u) => (
                <tr key={u.id} className="hover:bg-primary-faint/60">
                  <Td className="font-semibold">{u.profile?.displayName ?? "—"}</Td>
                  <Td className="text-ink-2">{u.email}</Td>
                  <Td className="whitespace-nowrap text-ink-2">{[u.profile?.city, u.profile?.country].filter(Boolean).join(" · ") || "—"}</Td>
                  <Td className="whitespace-nowrap text-muted">{fmt(u.invitedAt)}</Td>
                  <Td>
                    {u.status === "ACTIVE" ? <Badge tone="green">Activé</Badge> : u.invitedAt ? <Badge tone="yellow">Invité</Badge> : <Badge tone="gray">À inviter</Badge>}
                  </Td>
                </tr>
              ))}
            </TableShell>
          )}
        </Card>
      </div>
    </>
  );
}
