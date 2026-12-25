import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerEquipe } from "@/lib/equipe";
import { db } from "@/lib/db";
import { estPublic } from "@/lib/profil-public";
import { PREPARE_PAR_EQUIPE, aValider } from "@/lib/compte-prepare";
import { profileHref } from "@/lib/routes";
import { PageHead, Card, UserStatusBadge, BTN_SIMPLE, fmtDate, fmtDateTime } from "@/components/admin/ui";
import { FicheForm, LienForm, SupprimerForm, TitreForm } from "../fiche-form";

export const metadata: Metadata = { title: "Compte d'un membre" };

/* Un compte vu par l'équipe : fiche préparée à compléter et à envoyer, titre officiel, suppression. */

export default async function AdminComptePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string }> }) {
  const moi = await exigerEquipe();
  const [{ id }, { cree }] = await Promise.all([params, searchParams]);
  const u = await db.user.findUnique({
    where: { id },
    select: {
      id: true, email: true, status: true, role: true, importedFrom: true, invitedAt: true, createdAt: true,
      profile: { select: { slug: true, displayName: true, headline: true, officialTitle: true, country: true, city: true, bio: true, website: true, photo: true, visibility: true, user: { select: { status: true, importedFrom: true } }, _count: { select: { contents: { where: { type: { not: "ARTICLE" } } } } } } },
      _count: { select: { messagesSent: true, messagesReceived: true, applications: true } },
    },
  });
  if (!u?.profile || u.status === "DELETED") notFound();
  const p = u.profile;
  const prepare = u.importedFrom === PREPARE_PAR_EQUIPE && u.status === "PENDING_EMAIL";
  const admin = moi.role === "ADMIN";
  const messages = u._count.messagesSent + u._count.messagesReceived;

  return (
    <>
      <Link href="/admin/communaute" className="inline-flex min-h-10 items-center text-sm font-bold text-primary-dark hover:underline">← Tous les membres</Link>
      <PageHead title={p.displayName} desc={`${u.email}, inscription du ${fmtDate(u.createdAt)}`}>
        {estPublic(p) && <Link href={profileHref(p.slug)} className={BTN_SIMPLE}>Voir sur le site</Link>}
      </PageHead>
      <div className="space-y-6">
        {cree && prepare && !u.invitedAt && <p role="status" className="rounded-xl border border-primary bg-primary-faint px-4 py-3 text-sm text-primary-dark">Fiche créée. Relisez-la, puis envoyez le lien de validation.</p>}

        {prepare ? (
          <Card title="Validation par la personne" action={<UserStatusBadge status={u.status} />}>
            <div className="space-y-3 px-5 pb-5">
              <p className="max-w-prose text-[0.9375rem] text-ink-2">
                {u.invitedAt ? `Lien envoyé le ${fmtDateTime(u.invitedAt)}, valable 24 heures. La personne ne l'a pas encore ouvert.` : "Le lien n'est pas encore parti. La fiche reste invisible jusqu'à ce que la personne l'ouvre et la valide."}
              </p>
              {admin && <LienForm id={u.id} email={u.email} dejaEnvoye={Boolean(u.invitedAt)} />}
            </div>
          </Card>
        ) : (
          <Card title="État du compte" action={<UserStatusBadge status={u.status} />}>
            <p className="px-5 pb-5 text-[0.9375rem] text-ink-2">
              {estPublic(p) ? "La fiche est visible sur le site. Seule la personne peut la modifier." : aValider(p) ? "La personne a ouvert son lien, mais n'a pas encore validé sa fiche : elle reste invisible." : "La fiche n'est pas visible sur le site."}
            </p>
          </Card>
        )}

        {prepare && admin && (
          <Card title="Sa fiche">
            <FicheForm v={{ id: u.id, nom: p.displayName, email: u.email, headline: p.headline ?? "", officialTitle: p.officialTitle ?? "", country: p.country ?? "", city: p.city ?? "", bio: p.bio ?? "", website: p.website ?? "", photo: p.photo ?? "" }} />
          </Card>
        )}
        {!prepare && admin && <Card title="Titre officiel"><TitreForm id={u.id} titre={p.officialTitle ?? ""} /></Card>}

        {admin && u.id !== moi.id && (
          <Card title="Supprimer ce compte">
            <div className="space-y-4 px-5 pb-5">
              <p className="max-w-prose text-[0.9375rem] text-ink-2">
                Son nom, son e-mail, sa photo et ses messages sont effacés, et ses publications retirées du site. C&apos;est définitif. L&apos;adresse e-mail pourra servir à un nouveau compte.
              </p>
              <p className="text-[0.9375rem]">Ce compte contient : <strong>{p._count.contents}</strong> publication{p._count.contents > 1 ? "s" : ""}, <strong>{messages}</strong> message{messages > 1 ? "s" : ""}, <strong>{u._count.applications}</strong> candidature{u._count.applications > 1 ? "s" : ""}.</p>
              {u.role === "USER" ? <SupprimerForm id={u.id} /> : <p className="text-[0.9375rem] font-semibold">Cette personne fait partie de l&apos;équipe : retirez-la d&apos;abord dans Réglages → L&apos;équipe.</p>}
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
