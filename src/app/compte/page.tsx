import { enLigne } from "@/lib/en-ligne";
import Link from "next/link";
import { Bell } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { CONTENT_LABEL } from "@/lib/routes";
import { aValider } from "@/lib/compte-prepare";
import { adhesionActive, adhesionProposee, fmtEcheance, joursAvant, RAPPEL_JOURS } from "@/lib/adhesion";

/* Tableau de bord membre : l'activité du compte connecté. */

const STATUS: Record<string, { label: string; ok: boolean }> = {
  PUBLISHED: { label: "En ligne", ok: true },
  IN_MODERATION: { label: "En relecture", ok: false },
  DRAFT: { label: "Brouillon", ok: false },
  SCHEDULED: { label: "Programmé", ok: false },
  REJECTED: { label: "Supprimé par l'équipe", ok: false },
  EXPIRED: { label: "Expiré", ok: false },
  ARCHIVED: { label: "Archivé", ok: false },
};

export default async function ComptePage({ searchParams }: { searchParams: Promise<{ acces?: string }> }) {
  const [session, sp] = await Promise.all([auth(), searchParams]);
  const userId = session!.user.id;

  const [profile, contents, nbPublished, nbAlerts, alerts, nbMessages] = await Promise.all([
    db.profile.findUnique({ where: { userId }, select: { id: true, displayName: true, cvPublished: true, cvUrl: true, slug: true, visibility: true, user: { select: { importedFrom: true } } } }),
    db.content.findMany({
      where: { ownerProfile: { userId } },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, title: true, type: true, status: true },
    }),
    db.content.count({ where: { ownerProfile: { userId }, ...enLigne() } }),
    db.alert.count({ where: { userId } }),
    db.alert.findMany({ where: { userId }, take: 3, select: { id: true, keywordIds: true } }),
    db.message.count({ where: { toUserId: userId, readAt: null } }),
  ]);
  const prenom = (profile?.displayName ?? session!.user.name ?? "").split(" ")[0];
  const adhesion = (await adhesionProposee()) ? await adhesionActive(userId) : undefined;
  const joursAdhesion = joursAvant(adhesion?.endsAt);

  return (
    <div className="space-y-8">
      {sp.acces === "refuse" && (
        <p role="alert" className="rounded border border-accent bg-accent-light px-3 py-2.5 text-sm">
          L&apos;administration est réservée à la rédaction et à la modération.
        </p>
      )}

      <div>
        <h1 className="font-display text-2xl font-extrabold">Bonjour {prenom}</h1>
        <p className="mt-1 text-sm text-ink-2">Voici l&apos;activité de votre compte.</p>
      </div>

      {profile && aValider(profile) && (
        <aside className="flex flex-wrap items-center gap-4 border-l-4 border-accent bg-accent-light p-5">
          <p className="min-w-0 flex-1 basis-64"><strong>Votre fiche attend votre validation.</strong> L&apos;équipe du HCBE l&apos;a préparée : relisez-la, puis publiez-la. Personne ne la voit avant.</p>
          <Link href="/compte/profil" className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Relire ma fiche</Link>
        </aside>
      )}
      {adhesion === null && (
        <aside className="flex flex-wrap items-center gap-4 bg-accent-light p-5">
          <p className="min-w-0 flex-1 basis-64"><strong>Soutenez le HCBE.</strong> Votre compte est gratuit et le reste ; l&apos;adhésion annuelle (facultative) ajoute le badge « Membre HCBE » et quelques avantages réservés. Paiement Mobile Money ou carte.</p>
          <Link href="/compte/adhesion" className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Découvrir l&apos;adhésion</Link>
        </aside>
      )}
      {adhesion && joursAdhesion <= RAPPEL_JOURS && (
        <aside className="flex flex-wrap items-center gap-4 bg-primary-faint p-5">
          <p className="min-w-0 flex-1 basis-64">Votre adhésion HCBE se termine le <strong>{fmtEcheance(adhesion.endsAt)}</strong>. Aucun prélèvement automatique : renouvelez quand vous voulez.</p>
          <Link href="/compte/adhesion" className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Renouveler</Link>
        </aside>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { n: nbPublished, l: `publication${nbPublished > 1 ? "s" : ""} en ligne`, href: "/compte/publications" },
          { n: nbAlerts, l: `alerte${nbAlerts > 1 ? "s" : ""} active${nbAlerts > 1 ? "s" : ""}`, href: "/compte/alertes" },
          { n: nbMessages, l: `message${nbMessages > 1 ? "s" : ""} non lu${nbMessages > 1 ? "s" : ""}`, href: "/compte/messages" },
        ].map((s) => (
          <Link key={s.l} href={s.href} className="bg-paper-2 p-5 transition-colors hover:bg-primary-faint">
            <span className="font-display text-3xl font-extrabold text-primary">{s.n}</span>
            <p className="text-sm text-ink-2">{s.l}</p>
          </Link>
        ))}
      </section>

      <section>
        <h2 className="section-title mb-5 text-2xl">
          Mes <em>publications</em>
        </h2>
        {contents.length === 0 ? (
          <p className="border border-line p-5 text-sm text-muted">
            Vous n&apos;avez encore rien publié. Articles, offres, événements, annonces : tout passe par le guichet Publier.
          </p>
        ) : (
          <ul className="divide-y divide-line border border-line text-sm">
            {contents.map((c) => {
              const st = STATUS[c.status] ?? { label: c.status, ok: false };
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 p-4">
                  <span className="whitespace-nowrap rounded bg-primary-light px-2 py-0.5 text-xs font-bold text-primary-dark">
                    {CONTENT_LABEL[c.type]}
                  </span>
                  <p className="min-w-0 flex-1 font-bold">{c.title}</p>
                  <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-bold ${st.ok ? "bg-primary-light text-primary-dark" : "bg-accent-light text-ink"}`}>
                    {st.label}
                  </span>
                  <Link href="/compte/publications" className="whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                    Gérer
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Link href="/publier" className="mt-4 inline-block rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
          Publier un contenu
        </Link>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="bg-paper-2 p-6">
          <h2 className="section-title text-2xl">
            Mes <em>alertes</em>
          </h2>
          {alerts.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Aucune alerte : recevez par e-mail les offres et événements qui vous correspondent.</p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              {alerts.map((a) => (
                <span key={a.id} className="flex items-center gap-1.5 rounded-full border border-primary px-3 py-1.5 text-sm font-semibold text-primary-dark">
                  <Bell aria-hidden className="h-3.5 w-3.5" /> {(a.keywordIds as string[]).length} mot{(a.keywordIds as string[]).length > 1 ? "s" : ""}-clé{(a.keywordIds as string[]).length > 1 ? "s" : ""}
                </span>
              ))}
            </div>
          )}
          <Link href="/compte/alertes" className="mt-3 inline-block text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
            Gérer mes alertes
          </Link>
        </div>
        <div className="bg-paper-2 p-6">
          <h2 className="section-title text-2xl">
            Mon <em>profil public</em>
          </h2>
          <p className="mt-3 text-sm text-ink-2">
            {profile ? (
              <>
                Visible dans l&apos;annuaire :{" "}
                <Link href={`/communaute/membres/${profile.slug}`} className="font-bold text-primary hover:underline">
                  voir ma fiche
                </Link>
              </>
            ) : (
              "Profil non créé."
            )}
          </p>
          <Link href="/compte/profil" className="mt-3 inline-block text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
            Modifier mon profil
          </Link>
        </div>
      </section>
    </div>
  );
}
