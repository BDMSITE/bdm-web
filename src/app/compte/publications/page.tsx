import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { CONTENT_LABEL, contentHref } from "@/lib/routes";
import { EmptyState, fmtDate } from "@/components/site/content";
import { StatusBadge, etatReel } from "./status";
import { WithdrawButton, RepublishButton } from "./[id]/form";

export const metadata: Metadata = { title: "Mes publications" };

/* Contenus du membre connecté, tous statuts (CDC §7.16) : voir, modifier, retirer, republier. */

export default async function PublicationsPage({ searchParams }: { searchParams: Promise<{ envoye?: string }> }) {
  const sp = await searchParams;
  const session = await auth();
  if (!session?.user) redirect("/connexion?callbackUrl=/compte/publications");

  const contents = await db.content.findMany({
    where: { ownerProfile: { userId: session.user.id } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, title: true, slug: true, type: true, status: true, publishedAt: true, createdAt: true, expiresAt: true, moderationNote: true, event: { select: { startsAt: true, endsAt: true } } },
  });

  return (
    <div className="space-y-5">
      {sp.envoye === "1" && (
        <p role="status" className="rounded border border-primary bg-primary-faint px-3 py-2.5 text-sm text-primary-dark">
          C&apos;est en ligne ! Votre publication est visible sur le site. Vous pouvez la modifier ou la retirer à tout moment.
        </p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Mes publications</h1>
          <p className="mt-1 text-sm text-ink-2">Tout ce que vous avez publié sur le site, avec son statut.</p>
        </div>
        <Link href="/publier" className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
          + Publier
        </Link>
      </div>

      {contents.length === 0 ? (
        <EmptyState
          title="Aucune publication"
          text="Articles, offres, événements, annonces : tout ce que vous publiez apparaît ici."
          href="/publier"
          cta="Publier un contenu"
        />
      ) : (
        <>
          <p className="text-sm text-ink-2">
            {contents.length} contenu{contents.length > 1 ? "s" : ""}
          </p>
          <div className="overflow-x-auto border border-line">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-paper-2 text-left text-sm font-semibold text-ink-2">
                <tr>
                  <th className="px-4 py-2.5">Contenu</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Statut</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {contents.map((c) => (
                  <tr key={c.id} className="hover:bg-primary-faint">
                    <td className="px-4 py-3 font-bold">
                      <Link href={`/compte/publications/${c.id}`} className="hover:text-primary">{c.title}</Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-2">{CONTENT_LABEL[c.type]}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted">
                      {fmtDate(c.publishedAt ?? c.createdAt, { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={c.status} fini={etatReel(c)} />
                      {c.status === "REJECTED" && c.moderationNote && (
                        <span className="block w-full text-xs text-danger">Motif : {c.moderationNote}</span>
                      )}
                      {c.status === "PUBLISHED" && c.expiresAt && etatReel(c) !== "expire" && (
                        <span className="ml-2 whitespace-nowrap text-xs text-muted">jusqu&apos;au {fmtDate(c.expiresAt, { day: "numeric", month: "short" })}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                        {c.status === "PUBLISHED" && etatReel(c) !== "expire" && (
                          <Link href={contentHref(c.type, c.slug)} className="text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                            Voir la fiche
                          </Link>
                        )}
                        <Link href={`/compte/publications/${c.id}`} className="text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                          Modifier
                        </Link>
                        {c.status === "ARCHIVED" ? <RepublishButton id={c.id} compact /> : c.status !== "REJECTED" && <WithdrawButton id={c.id} compact />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="text-xs text-muted">
        Vos publications et vos modifications sont en ligne aussitôt. L&apos;équipe peut supprimer un contenu qui ne respecte pas les{" "}
        <Link href="/legal/cgu" className="underline underline-offset-2 hover:text-primary">règles de publication</Link> : corrigez-le, elle le relit avant de le remettre en ligne.
      </p>
    </div>
  );
}
