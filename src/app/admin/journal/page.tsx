import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { pageParam, type Param } from "@/lib/params";
import { PageHead, Card, Badge, TableShell, Th, Td, EmptyState, fmtDateTime, fmtNumber, AUDIT_ACTION_LABEL, auditDetail } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Historique" };

/* Journal d'audit : qui a fait quoi, quand (AuditLog), 50 par page. */

const PAR_PAGE = 50;

type Props = { searchParams: Promise<{ page?: Param }> };

export default async function AdminJournalPage({ searchParams }: Props) {
  await exigerEquipe();
  const total = await db.auditLog.count();
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const page = Math.min(pageParam((await searchParams).page), pages);
  const logs = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAR_PAGE,
    take: PAR_PAGE,
    include: { user: { select: { name: true, email: true } } },
  });

  return (
    <>
      <PageHead title="Historique" desc={`Qui a fait quoi, et quand. ${fmtNumber(total)} action${total > 1 ? "s" : ""} au total.`} />

      <Card title={`Page ${page} sur ${pages}`}>
        {logs.length === 0 ? (
          <EmptyState title="Aucune action enregistrée.">
            Chaque publication, refus, blocage ou réglage laisse une trace ici.
          </EmptyState>
        ) : (
          <TableShell head={<><Th>Quand</Th><Th>Action</Th><Th>Détail</Th><Th>Par</Th></>}>
            {logs.map((l) => {
              const detail = auditDetail(l.meta) ?? "—";
              return (
                <tr key={l.id} className="hover:bg-primary-faint/60">
                  <Td className="whitespace-nowrap text-muted">{fmtDateTime(l.createdAt)}</Td>
                  <Td><Badge tone="gray">{AUDIT_ACTION_LABEL[l.action] ?? l.action}</Badge></Td>
                  <Td className="max-w-[360px] truncate font-semibold">{detail}</Td>
                  <Td className="text-ink-2">{l.user?.name ?? l.user?.email ?? "Automatique"}</Td>
                </tr>
              );
            })}
          </TableShell>
        )}
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5 text-sm">
            {page > 1 ? (
              <Link href={`/admin/journal?page=${page - 1}`} className="font-bold text-primary hover:underline">Plus récent</Link>
            ) : (
              <span />
            )}
            {page < pages ? (
              <Link href={`/admin/journal?page=${page + 1}`} className="font-bold text-primary hover:underline">Plus ancien</Link>
            ) : (
              <span />
            )}
          </div>
        )}
      </Card>
    </>
  );
}
