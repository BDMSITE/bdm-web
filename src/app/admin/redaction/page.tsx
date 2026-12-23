import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { contentHref } from "@/lib/routes";
import { setContentStatusAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { PageHead, StatCard, Card, TableShell, Th, Td, EmptyState, TypeBadge, ContentStatusBadge, EditLink, fmtDate, fmtNumber } from "@/components/admin/ui";
import { ArticleForm } from "./article-form";

export const metadata: Metadata = { title: "Articles" };

/* Rédaction : tous les articles (rédaction + membres, tous statuts) et création d'un article. */

export default async function RedactionPage() {
  await exigerEquipe();
  const [articles, publies, brouillons, enModeration] = await Promise.all([
    db.content.findMany({
      where: { type: { in: ["ARTICLE", "MEMBER_ARTICLE"] } },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        type: true,
        title: true,
        slug: true,
        status: true,
        featured: true,
        publishedAt: true,
        updatedAt: true,
        views: true,
        ownerProfile: { select: { displayName: true } },
      },
    }),
    db.content.count({ where: { type: { in: ["ARTICLE", "MEMBER_ARTICLE"] }, status: "PUBLISHED" } }),
    db.content.count({ where: { type: { in: ["ARTICLE", "MEMBER_ARTICLE"] }, status: "DRAFT" } }),
    db.content.count({ where: { type: { in: ["ARTICLE", "MEMBER_ARTICLE"] }, status: "IN_MODERATION" } }),
  ]);

  return (
    <>
      <PageHead title="Articles" desc="Les articles du magazine, écrits par l'équipe ou publiés par les membres.">
        <ArticleForm />
      </PageHead>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3">
        <StatCard label="Articles en ligne" value={fmtNumber(publies)} />
        <StatCard label="Brouillons" value={fmtNumber(brouillons)} />
        <StatCard label="À relire" value={fmtNumber(enModeration)} tone={enModeration ? "warn" : "default"} />
      </div>

      <Card title={`Articles (${articles.length}${articles.length === 100 ? ", 100 plus récents" : ""})`}>
        {articles.length === 0 ? (
          <EmptyState title="Aucun article pour l'instant.">
            Cliquez sur « Écrire un article ». Ceux que publient les membres apparaîtront aussi ici.
          </EmptyState>
        ) : (
          <TableShell head={<><Th>Titre</Th><Th>Origine</Th><Th>Auteur</Th><Th>État</Th><Th>Publié</Th><Th>Vues</Th><Th>&nbsp;</Th></>}>
            {articles.map((a) => (
              <tr key={a.id} className="hover:bg-primary-faint/60">
                <Td className="max-w-[230px]">
                  <p className="line-clamp-2 font-semibold">{a.title}</p>
                  {a.featured && <p className="text-xs text-muted">À la une</p>}
                </Td>
                <Td><TypeBadge type={a.type} /></Td>
                <Td className="text-ink-2">{a.ownerProfile?.displayName ?? "—"}</Td>
                <Td><ContentStatusBadge status={a.status} /></Td>
                <Td className="whitespace-nowrap text-muted">{fmtDate(a.publishedAt)}</Td>
                <Td className="tabular-nums text-ink-2">{fmtNumber(a.views)}</Td>
                <Td>
                  <div className="flex flex-nowrap justify-end gap-2">
                    <EditLink id={a.id} />
                    {a.status === "PUBLISHED" ? (
                      <Link href={contentHref(a.type, a.slug)} className="inline-flex min-h-9 items-center whitespace-nowrap rounded-lg border border-line bg-paper px-3 text-[0.8125rem] font-bold text-ink hover:border-primary hover:text-primary-dark">
                        Voir
                      </Link>
                    ) : a.status !== "IN_MODERATION" ? (
                      <ActionButton action={setContentStatusAction} fields={{ id: a.id, status: "PUBLISHED" }} label="Publier" tone="primary" />
                    ) : null}
                    {a.status !== "ARCHIVED" && a.status !== "REJECTED" && a.status !== "IN_MODERATION" && (
                      <ActionButton action={setContentStatusAction} fields={{ id: a.id, status: "ARCHIVED" }} label="Retirer" confirm={`Retirer « ${a.title} » du site ? Vous pourrez le remettre en ligne.`} />
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </TableShell>
        )}
      </Card>
    </>
  );
}
