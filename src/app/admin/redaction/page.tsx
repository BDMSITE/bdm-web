import { exigerEquipe } from "@/lib/equipe";
import type { Metadata } from "next";
import type { ContentType } from "@prisma/client";
import { db } from "@/lib/db";
import { enLigne } from "@/lib/en-ligne";
import { LIGNE, PAR_PAGE, lireListe, nbPages, type ParamsListe } from "@/lib/admin-liste";
import { ActionsContenu, PagesListe, RechercheListe } from "@/components/admin/liste-outils";
import { PageHead, StatCard, Card, TableShell, Th, Td, EmptyState, TypeBadge, ContentStatusBadge, fmtDate, fmtNumber } from "@/components/admin/ui";
import { ArticleForm } from "./article-form";

export const metadata: Metadata = { title: "Articles" };

/* Rédaction : tous les articles (rédaction + membres, tous statuts) et création d'un article. */

export default async function RedactionPage({ searchParams }: { searchParams: Promise<ParamsListe> }) {
  await exigerEquipe();
  const liste = await lireListe(await searchParams);
  const where = { ...liste.where, type: { in: ["ARTICLE", "MEMBER_ARTICLE"] as ContentType[] } };
  const total = await db.content.count({ where });
  const page = Math.min(liste.page, nbPages(total));
  const [articles, publies, brouillons, enModeration] = await Promise.all([
    db.content.findMany({ where, orderBy: { updatedAt: "desc" }, take: PAR_PAGE, skip: (page - 1) * PAR_PAGE, select: { ...LIGNE, featured: true, views: true } }),
    db.content.count({ where: { type: { in: ["ARTICLE", "MEMBER_ARTICLE"] }, ...enLigne() } }),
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

      <RechercheListe base="/admin/redaction" q={liste.q} etat={liste.etat} />
      <Card title={`${fmtNumber(total)} article${total > 1 ? "s" : ""}`}>
        {articles.length === 0 && (liste.q || liste.etat) ? (
          <EmptyState title="Aucun article ne correspond à votre recherche." />
        ) : articles.length === 0 ? (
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
                <Td><ContentStatusBadge status={a.status} passe={!!a.expiresAt && a.expiresAt < new Date()} /></Td>
                <Td className="whitespace-nowrap text-muted">{fmtDate(a.publishedAt)}</Td>
                <Td className="tabular-nums text-ink-2">{fmtNumber(a.views)}</Td>
                <Td>
                  <ActionsContenu c={a} />
                </Td>
              </tr>
            ))}
          </TableShell>
        )}
        <PagesListe base="/admin/redaction" page={page} total={total} params={{ q: liste.q, etat: liste.etat }} />
      </Card>
    </>
  );
}
