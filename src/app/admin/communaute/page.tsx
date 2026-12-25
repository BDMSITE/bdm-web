import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import type { AccountType } from "@prisma/client";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { setUserStatusAction, setProVerifiedAction } from "@/lib/actions/admin";
import { flag } from "@/lib/settings";
import { ActionButton } from "@/components/admin/action-button";
import { PageHead, StatCard, Card, Badge, TableShell, Th, Td, EmptyState, UserStatusBadge, BTN_PRINCIPAL, BTN_LIGNE, fmtDate, fmtNumber } from "@/components/admin/ui";
import { pageParam, simples, type Param } from "@/lib/params";
import { idsComptes } from "@/lib/sans-accent";
import { PREPARE_PAR_EQUIPE } from "@/lib/compte-prepare";

export const metadata: Metadata = { title: "Membres" };

/* Communauté : comptes par type (chiffres réels), recherche (nom, e-mail, ville), filtres type / statut,
   pagination par 50, suspension / réactivation. */

const PAR_PAGE = 50;
const STATUTS = ["ACTIVE", "PENDING_EMAIL", "SUSPENDED", "PRO_A_VALIDER"] as const;
const STATUT_LABEL: Record<string, string> = { ACTIVE: "Actifs", PENDING_EMAIL: "Jamais connectés (e-mail à confirmer)", SUSPENDED: "Bloqués", PRO_A_VALIDER: "Fiches pro à valider" };

const TYPE_LABEL: Record<AccountType, string> = {
  MEMBER: "Particuliers",
  COMPANY: "Entreprises",
  ASSOCIATION: "Associations",
  ARTIST: "Artistes",
};

const TYPE_LABEL_SINGULIER: Record<AccountType, string> = {
  MEMBER: "Particulier",
  COMPANY: "Entreprise",
  ASSOCIATION: "Association",
  ARTIST: "Artiste",
};

export default async function AdminCommunautePage({ searchParams }: { searchParams: Promise<Partial<Record<"q" | "type" | "statut" | "page" | "supprime", Param>>> }) {
  await exigerEquipe();
  const sp = simples(await searchParams);
  const q = (sp.q ?? "").trim().slice(0, 80);
  const type = (["MEMBER", "COMPANY", "ASSOCIATION", "ARTIST"] as const).find((t) => t === sp.type);
  const statut = STATUTS.find((s) => s === sp.statut);
  const page = pageParam(sp.page);
  const where = {
    status: statut === "PRO_A_VALIDER" ? ("ACTIVE" as const) : (statut ?? { not: "DELETED" as const }),
    ...(statut === "PRO_A_VALIDER" && { accountType: { not: "MEMBER" as const }, profile: { proVerifiedAt: null } }),
    ...(type && { accountType: type }),
    ...(q && { id: { in: await idsComptes(q) } }),
  };
  const validationPro = await flag("communaute.validation_pro");
  const [session, parType, parTypeActifs, total, derniers] = await Promise.all([
    auth(),
    db.user.groupBy({ by: ["accountType"], where: { status: { not: "DELETED" } }, _count: { _all: true } }),
    db.user.groupBy({ by: ["accountType"], where: { status: "ACTIVE" }, _count: { _all: true } }),
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAR_PAGE,
      skip: (page - 1) * PAR_PAGE,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        accountType: true,
        status: true,
        importedFrom: true,
        createdAt: true,
        profile: { select: { displayName: true, slug: true, city: true, country: true, proVerifiedAt: true, officialTitle: true } },
      },
    }),
  ]);

  const count = (rows: typeof parType, t: AccountType) => rows.find((r) => r.accountType === t)?._count._all ?? 0;
  const types: AccountType[] = ["MEMBER", "COMPANY", "ASSOCIATION", "ARTIST"];
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const lien = (p: number) => {
    const u = new URLSearchParams();
    if (q) u.set("q", q);
    if (type) u.set("type", type);
    if (statut) u.set("statut", statut);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return `/admin/communaute${s ? `?${s}` : ""}`;
  };
  const INPUT = "rounded-xl border border-line bg-paper px-3 py-2 text-sm focus:border-primary focus:outline-none";

  return (
    <>
      <PageHead title="Tous les membres" desc="Particuliers, entreprises, associations et artistes inscrits sur le site.">
        <Link href="/admin/communaute/nouveau" className={BTN_PRINCIPAL}>Créer un compte</Link>
        <a href="/api/admin/export/annuaire" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-xl border border-line bg-paper px-4 py-2 text-sm font-bold text-ink hover:border-primary hover:text-primary-dark">
          Télécharger la liste
        </a>
      </PageHead>

      {sp.supprime && <p role="status" className="mb-4 rounded-xl border border-primary bg-primary-faint px-4 py-3 text-sm text-primary-dark">Compte supprimé.</p>}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {types.map((t) => (
          <StatCard key={t} label={TYPE_LABEL[t]} value={fmtNumber(count(parType, t))} hint={`${fmtNumber(count(parTypeActifs, t))} actif${count(parTypeActifs, t) > 1 ? "s" : ""} `} />
        ))}
      </div>

      <form action="/admin/communaute" className="mt-6 flex flex-wrap items-center gap-2">
        <input type="search" name="q" defaultValue={q} aria-label="Rechercher un compte" placeholder="Nom, e-mail, ville…" className={`${INPUT} w-full sm:w-72`} />
        <select name="type" defaultValue={type ?? ""} aria-label="Type de compte" className={INPUT}>
          <option value="">Tous les types</option>
          {types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <select name="statut" defaultValue={statut ?? ""} aria-label="État" className={INPUT}>
          <option value="">Tous les états</option>
          {STATUTS.map((s) => <option key={s} value={s}>{STATUT_LABEL[s]}</option>)}
        </select>
        <button className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary-dark">Rechercher</button>
        {(q || type || statut) && <Link href="/admin/communaute" className="text-sm font-semibold text-ink-2 hover:text-primary">Effacer</Link>}
      </form>

      <Card className="mt-4" title={`${fmtNumber(total)} compte${total > 1 ? "s" : ""}${q ? ` pour « ${q} »` : ""}${pages > 1 ? `, page ${page} sur ${pages}` : ""}`}>
        {derniers.length === 0 ? (
          <EmptyState title="Aucun compte ne correspond." />
        ) : (
          <TableShell head={<><Th>Compte</Th><Th>Type</Th><Th>Lieu</Th><Th>Inscrit le</Th><Th>État</Th><Th>&nbsp;</Th></>}>
            {derniers.map((u) => (
              <tr key={u.id} className="hover:bg-primary-faint/60">
                <Td>
                  <p className="font-semibold">
                    {u.profile ? (
                      <Link href={`/communaute/membres/${u.profile.slug}`} className="hover:text-primary hover:underline">{u.profile.displayName}</Link>
                    ) : (
                      u.name ?? "—"
                    )}
                    {u.profile?.officialTitle && <Badge tone="green">{u.profile.officialTitle}</Badge>}
                    {u.role !== "USER" && <Badge tone="gray">{u.role === "ADMIN" ? "Admin" : u.role === "MODERATOR" ? "Modération" : u.role === "REGIE" ? "Régie" : "Rédaction"}</Badge>}
                  </p>
                  <p className="text-xs text-muted">{u.email}{u.importedFrom ? (u.importedFrom === PREPARE_PAR_EQUIPE ? ", préparé par l'équipe" : ", ancien fichier du HCBE") : ""}</p>
                </Td>
                <Td className="text-ink-2">
                  {TYPE_LABEL_SINGULIER[u.accountType]}
                  {validationPro && u.accountType !== "MEMBER" && (u.profile?.proVerifiedAt ? <Badge tone="green">Validée</Badge> : <Badge tone="yellow">À valider</Badge>)}
                </Td>
                <Td className="whitespace-nowrap text-ink-2">{[u.profile?.city, u.profile?.country].filter(Boolean).join(", ") || "—"}</Td>
                <Td className="whitespace-nowrap text-muted">{fmtDate(u.createdAt)}</Td>
                <Td><UserStatusBadge status={u.status} /></Td>
                <Td>
                  <div className="flex flex-nowrap justify-end gap-2">
                    <Link href={`/admin/communaute/${u.id}`} className={BTN_LIGNE}>Ouvrir<span className="sr-only"> le compte de {u.profile?.displayName ?? u.email}</span></Link>
                    {validationPro && u.accountType !== "MEMBER" && u.profile && (
                      u.profile.proVerifiedAt
                        ? <ActionButton action={setProVerifiedAction} fields={{ id: u.id, decision: "revoke" }} label="Retirer de l'annuaire" />
                        : <ActionButton action={setProVerifiedAction} fields={{ id: u.id, decision: "approve" }} label="Valider la fiche" tone="primary" />
                    )}
                    {u.id === session?.user?.id ? (
                      <span className="text-xs text-muted">vous</span>
                    ) : u.status === "SUSPENDED" ? (
                      <ActionButton action={setUserStatusAction} fields={{ id: u.id, status: "ACTIVE" }} label="Débloquer" tone="primary" />
                    ) : u.status === "ACTIVE" ? (
                      <ActionButton action={setUserStatusAction} fields={{ id: u.id, status: "SUSPENDED" }} label="Bloquer" tone="danger" confirm={`Bloquer le compte ${u.email} ? Cette personne ne pourra plus se connecter. Vous pourrez la débloquer.`} />
                    ) : null}
                  </div>
                </Td>
              </tr>
            ))}
          </TableShell>
        )}
        {pages > 1 && (
          <nav aria-label="Pagination" className="flex items-center justify-between border-t border-line px-4 py-2.5 text-sm">
            {page > 1 ? <Link href={lien(page - 1)} className="font-bold text-primary hover:underline">← Précédents</Link> : <span />}
            <span className="text-xs text-muted">{(page - 1) * PAR_PAGE + 1}–{Math.min(page * PAR_PAGE, total)} sur {fmtNumber(total)}</span>
            {page < pages ? <Link href={lien(page + 1)} className="font-bold text-primary hover:underline">Suivants →</Link> : <span />}
          </nav>
        )}
        <p className="border-t border-line px-5 py-3 text-[0.8125rem] text-muted">
          Une personne bloquée ne peut plus se connecter (sous 5 minutes) ; ce qu&apos;elle a publié reste visible.
          {validationPro ? " Les fiches entreprise, association et artiste n'apparaissent dans leur annuaire qu'après « Valider la fiche »." : ""}
        </p>
      </Card>
    </>
  );
}
