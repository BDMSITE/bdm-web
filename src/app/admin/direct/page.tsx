import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import type { ContentType } from "@prisma/client";
import { db } from "@/lib/db";
import { CONTENT_LABEL, contentHref } from "@/lib/routes";
import { toggleFeaturedAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { tickerItems, TICKER_SIZE } from "@/components/site/live-ticker";
import { PageHead, Card, Badge, TableShell, Th, Td, EmptyState, TypeBadge, fmtDateTime } from "@/components/admin/ui";

export const metadata: Metadata = { title: "Bandeau En direct" };

/* Bandeau « En direct » : les contenus épinglés (Content.featured) passent en tête,
   complétés par les derniers contenus publiés jusqu'à TICKER_SIZE (composant LiveTicker).
   Épingler / désépingler = toggleFeaturedAction. */

export default async function AdminDirectPage() {
  await exigerEquipe();
  const [bandeau, epingles, recents] = await Promise.all([
    tickerItems(),
    db.content.findMany({
      where: { status: "PUBLISHED", featured: true },
      orderBy: { publishedAt: "desc" },
      take: 50,
      select: { id: true, type: true, title: true, slug: true, city: true, publishedAt: true },
    }),
    db.content.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      take: 30,
      select: { id: true, type: true, title: true, slug: true, city: true, publishedAt: true, featured: true },
    }),
  ]);

  const libelle = (it: { type: ContentType; title: string; city: string | null }) =>
    `${CONTENT_LABEL[it.type]} : ${it.title}${it.city ? ` — ${it.city}` : ""}`;

  return (
    <>
      <PageHead
        title="Bandeau « En direct »"
        desc={`La ligne qui défile en haut du site. Épinglez un contenu pour qu'il passe en premier ; le reste se remplit tout seul avec les derniers publiés (${TICKER_SIZE} au total).`}
      >
        <Link href="/" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-xl border border-line bg-paper px-4 py-2 text-sm font-bold text-ink hover:border-primary hover:text-primary-dark">
          Voir sur le site
        </Link>
      </PageHead>

      <div className="space-y-6">
        <Card title="En ce moment dans le bandeau">
          {bandeau.length === 0 ? (
            <EmptyState title="Le bandeau est masqué : aucun contenu publié.">
              Dès qu&apos;un contenu est publié, il apparaît ici et sur le site.
            </EmptyState>
          ) : (
            <TableShell head={<><Th>Ordre</Th><Th>Type</Th><Th>Message affiché</Th><Th>Publié le</Th><Th>&nbsp;</Th></>}>
              {bandeau.map((it, i) => (
                <tr key={it.id} className="hover:bg-primary-faint/60">
                  <Td className="tabular-nums text-muted">{i + 1}</Td>
                  <Td><TypeBadge type={it.type} /></Td>
                  <Td className="font-semibold">
                    <Link href={contentHref(it.type, it.slug)} className="hover:text-primary hover:underline">{libelle(it)}</Link>
                    {it.featured && <span className="ml-2"><Badge tone="yellow">Épinglé</Badge></span>}
                  </Td>
                  <Td className="whitespace-nowrap text-muted">{fmtDateTime(it.publishedAt)}</Td>
                  <Td>
                    <div className="flex justify-end">
                      <ActionButton action={toggleFeaturedAction} fields={{ id: it.id }} label={it.featured ? "Désépingler" : "Épingler"} />
                    </div>
                  </Td>
                </tr>
              ))}
            </TableShell>
          )}
          <p className="border-t border-line px-5 py-3 text-[0.8125rem] text-muted">
            Pour enlever un contenu non épinglé, retirez-le du site depuis sa page dans « Publier ».
          </p>
        </Card>

        <Card title={`Épinglés (${epingles.length})`}>
          {epingles.length === 0 ? (
            <EmptyState title="Aucun contenu épinglé.">
              Choisissez un contenu dans la liste du dessous : il passera en tête du bandeau.
            </EmptyState>
          ) : (
            <TableShell head={<><Th>Type</Th><Th>Message affiché</Th><Th>Publié le</Th><Th>&nbsp;</Th></>}>
              {epingles.map((it) => (
                <tr key={it.id} className="hover:bg-primary-faint/60">
                  <Td><TypeBadge type={it.type} /></Td>
                  <Td className="font-semibold">
                    <Link href={contentHref(it.type, it.slug)} className="hover:text-primary hover:underline">{libelle(it)}</Link>
                  </Td>
                  <Td className="whitespace-nowrap text-muted">{fmtDateTime(it.publishedAt)}</Td>
                  <Td>
                    <div className="flex justify-end">
                      <ActionButton action={toggleFeaturedAction} fields={{ id: it.id }} label="Désépingler" />
                    </div>
                  </Td>
                </tr>
              ))}
            </TableShell>
          )}
          <p className="border-t border-line px-5 py-3 text-[0.8125rem] text-muted">
            Un contenu épinglé est aussi mis en avant dans sa rubrique ; un article épinglé passe à la une de l&apos;accueil.
            {epingles.length > TICKER_SIZE && ` Seuls les ${TICKER_SIZE} épinglés les plus récents tiennent dans le bandeau.`}
          </p>
        </Card>

        <Card title="Choisir quoi épingler">
          {recents.length === 0 ? (
            <EmptyState title="Aucun contenu publié." />
          ) : (
            <TableShell head={<><Th>Type</Th><Th>Contenu</Th><Th>Publié le</Th><Th>&nbsp;</Th></>}>
              {recents.map((it) => (
                <tr key={it.id} className="hover:bg-primary-faint/60">
                  <Td><TypeBadge type={it.type} /></Td>
                  <Td className="font-semibold">
                    <Link href={contentHref(it.type, it.slug)} className="hover:text-primary hover:underline">{it.title}</Link>
                    {it.city && <span className="ml-1 font-normal text-muted">— {it.city}</span>}
                    {it.featured && <span className="ml-2"><Badge tone="yellow">Épinglé</Badge></span>}
                  </Td>
                  <Td className="whitespace-nowrap text-muted">{fmtDateTime(it.publishedAt)}</Td>
                  <Td>
                    <div className="flex justify-end">
                      <ActionButton action={toggleFeaturedAction} fields={{ id: it.id }} label={it.featured ? "Désépingler" : "Épingler"} />
                    </div>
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
