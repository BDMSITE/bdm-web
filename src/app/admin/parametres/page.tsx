import { exigerEquipe } from "@/lib/equipe";
import Link from "next/link";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHead, Card, Badge, Choix, TableShell, Th, Td } from "@/components/admin/ui";
import { SettingsForm } from "./settings-form";
import { getSettings, maintenance, SOCIAL_NETWORKS, NUMBER_SETTINGS, FLAG_SETTINGS } from "@/lib/settings";
import { FlagsForm } from "./flags-form";
import { MaintenanceForm } from "./maintenance-form";
import { RoleSelect, AddTeamMemberForm } from "./role-form";
import { resetTwoFactorAction } from "@/lib/actions/admin";
import { ActionButton } from "@/components/admin/action-button";
import { keysPresent } from "@/lib/kkiapay";
import { stripeKeysPresent } from "@/lib/stripe";
import { paiementConfig } from "@/lib/paiement";

export const metadata: Metadata = { title: "Réglages" };

/* Réglages, en quatre onglets (?onglet=…) du plus courant au plus technique :
   Le site (ouvert / fermé, réseaux sociaux), L'équipe, Les règles (options et limites),
   Technique (état des services, pour le développeur). Aucun secret n'est affiché. */

const ONGLETS = [
  { id: "site", label: "Le site" },
  { id: "equipe", label: "L'équipe" },
  { id: "regles", label: "Les règles" },
  { id: "technique", label: "Technique" },
] as const;

export const dynamic = "force-dynamic";

function Etat({ ok, oui, non }: { ok: boolean; oui: string; non: string }) {
  return ok ? <Badge tone="green">{oui}</Badge> : <Badge tone="yellow">{non}</Badge>;
}

export default async function AdminParametresPage({ searchParams }: { searchParams: Promise<{ onglet?: string }> }) {
  await exigerEquipe();
  const [session, sp] = await Promise.all([auth(), searchParams]);
  const onglet = ONGLETS.find((o) => o.id === sp.onglet)?.id ?? "site";
  const me = session?.user;
  const isAdmin = me?.role === "ADMIN";
  const env = process.env;
  const mail = env.BREVO_API_KEY ? "Brevo" : env.RESEND_API_KEY ? "Resend" : null;
  const settings = await getSettings();
  const maint = await maintenance();
  const paiement = await paiementConfig();
  const socialsManquants = SOCIAL_NETWORKS.filter((n) => !settings[n.key]).map((n) => n.label);
  /* Tout ce qui existe sur le site mais n'est pas encore configuré : à traiter avant l'ouverture. */
  const aConfigurer = [
    !mail && { l: "Envoi d'e-mails (Brevo)", d: "Sans clé, aucun e-mail ne part : activation des comptes, invitations, alertes, relais. Clé à poser dans Vercel (BREVO_API_KEY)." },
    !env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && { l: "Anti-robot (Turnstile)", d: "Inscription et contact sans protection anti-robot." },
    socialsManquants.length > 0 && { l: `Réseaux sociaux : ${socialsManquants.join(", ")}`, d: "Icônes visibles mais renvoyant vers Contact. Renseigner les liens ci-dessous." },
    !env.NEXT_PUBLIC_MAPTILER_KEY && { l: "Fond de carte (MapTiler)", d: "Facultatif : fond OpenStreetMap en attendant." },
    !keysPresent("sandbox") && !keysPresent("live") && { l: "Paiements zone franc (KKiaPay)", d: "Adhésions HCBE par Mobile Money : poser KKIAPAY_SANDBOX_PUBLIC_KEY / _PRIVATE_KEY / _SECRET_KEY / _WEBHOOK_SECRET (test) puis KKIAPAY_LIVE_* dans Vercel, déclarer le webhook /api/kkiapay/webhook dans KKiaPay." },
    !stripeKeysPresent("test") && !stripeKeysPresent("live") && { l: "Paiements hors zone franc (Stripe)", d: "Adhésions HCBE par carte en €/$ : poser STRIPE_TEST_SECRET_KEY / _WEBHOOK_SECRET puis STRIPE_LIVE_* dans Vercel, déclarer le webhook /api/stripe/webhook (checkout.session.completed) dans Stripe." },
  ].filter(Boolean) as { l: string; d: string }[];

  let baseOk = false;
  try {
    await db.$queryRaw`SELECT 1`;
    baseOk = true;
  } catch {
    baseOk = false;
  }

  const equipe = await db.user.findMany({
    where: { role: { in: ["EDITOR", "MODERATOR", "REGIE", "ADMIN"] }, status: { not: "DELETED" } },
    orderBy: [{ role: "desc" }, { createdAt: "asc" }],
    select: { id: true, name: true, email: true, role: true, status: true, twoFactorSecret: true },
  });

  const services = [
    { l: "Base de données (Postgres)", etat: <Etat ok={baseOk} oui="Connectée" non="Injoignable" />, note: baseOk ? "Prisma répond." : "Vérifier DATABASE_URL." },
    { l: "E-mails transactionnels", etat: <Etat ok={!!mail} oui={`Configuré (${mail})`} non="Non configuré" />, note: mail ? `Expéditeur : ${env.EMAIL_FROM ?? "non défini"}` : "Sans clé, les e-mails s'affichent dans les logs du serveur." },
    { l: "Recherche", etat: <Etat ok={!!env.MEILI_HOST} oui="Meilisearch" non="Repli Postgres" />, note: env.MEILI_HOST ? "Tolérance aux fautes et facettes." : "Recherche par mots exacts (ILIKE), mêmes pages." },
    { l: "Cartes (MapTiler)", etat: <Etat ok={!!env.NEXT_PUBLIC_MAPTILER_KEY} oui="Configuré" non="Non configuré" />, note: env.NEXT_PUBLIC_MAPTILER_KEY ? "" : "Fond de carte OpenStreetMap par défaut." },
    { l: "Paiements zone franc (KKiaPay)", etat: <Etat ok={paiement.kkia.ready} oui={paiement.kkia.live ? "Live (paiements réels)" : "Mode test (sandbox)"} non="Non configuré" />, note: `Mobile Money, carte, wallet, en FCFA. Clés test : ${keysPresent("sandbox") ? "oui" : "non"} · live : ${keysPresent("live") ? "oui" : "non"} · webhook ${paiement.kkia.mode} : ${paiement.kkia.webhookReady ? "oui" : "non"}.${paiement.kkia.enTest ? " ⚠️ « Encaisser pour de vrai » est coché mais seules les clés sandbox sont posées : KKiaPay est mis hors service pour ne pas encaisser en simulé. Posez les clés live, ou décochez l'interrupteur." : ""}` },
    { l: "Paiements hors zone franc (Stripe)", etat: <Etat ok={paiement.stripe.ready} oui={paiement.stripe.live ? "Live (paiements réels)" : "Mode test"} non="Non configuré" />, note: `Carte en €, $ US, $ CA au prix affiché. Clés test : ${stripeKeysPresent("test") ? "oui" : "non"} · live : ${stripeKeysPresent("live") ? "oui" : "non"} · webhook ${paiement.stripe.mode} : ${paiement.stripe.webhookReady ? "oui" : "non"}. Bascule test / réel : « Sécurité & validation ».${paiement.stripe.enTest ? " ⚠️ « Encaisser pour de vrai » est coché mais seules les clés de test sont posées : Stripe est mis hors service, les membres hors zone franc basculent sur la carte KKiaPay." : ""}` },
    { l: "Authentification", etat: <Etat ok={!!env.AUTH_SECRET && env.AUTH_SECRET !== "change-me"} oui="Secret défini" non="Secret à définir" />, note: "Sessions JWT, mot de passe + lien magique." },
  ];

  const ROLE: Record<string, { l: string; tone: "green" | "blue" | "gray" | "yellow" }> = {
    ADMIN: { l: "Administrateur", tone: "green" },
    MODERATOR: { l: "Modération", tone: "blue" },
    EDITOR: { l: "Rédaction", tone: "blue" },
    REGIE: { l: "Régie publicitaire", tone: "yellow" },
    USER: { l: "Membre", tone: "gray" },
  };

  const reglesGenerales = NUMBER_SETTINGS.filter((n) => !n.key.startsWith("adhesion."));
  const tarifs = NUMBER_SETTINGS.filter((n) => n.key.startsWith("adhesion."));
  const champs = (liste: typeof NUMBER_SETTINGS[number][]) => liste.map((n) => ({ key: n.key, label: n.label, type: "number" as const, hint: n.hint, placeholder: String(n.default) }));

  return (
    <>
      <PageHead title="Réglages" desc={isAdmin ? "Chaque changement s'applique tout de suite sur le site." : "Vous pouvez consulter ces réglages. Seul un administrateur peut les changer."} />

      <Choix label="Réglages" items={ONGLETS.map((o) => ({ href: o.id === "site" ? "/admin/parametres" : `/admin/parametres?onglet=${o.id}`, label: o.label, actif: o.id === onglet }))} />

      {onglet === "site" && (
        <div className="space-y-6">
          <Card title={maint.on ? "Le site est fermé aux visiteurs" : "Le site est ouvert aux visiteurs"} action={maint.on ? <Badge tone="red">Fermé</Badge> : <Badge tone="green">Ouvert</Badge>}>
            <MaintenanceForm key={String(maint.on)} on={maint.on} message={maint.message} canEdit={isAdmin} />
          </Card>
          <Card title="Réseaux sociaux">
            <SettingsForm fields={SOCIAL_NETWORKS.map((n) => ({ key: n.key, label: n.label }))} values={settings} canEdit={isAdmin} note="Collez l'adresse de chaque page. Sans adresse, l'icône mène à la page Contact." />
          </Card>
        </div>
      )}

      {onglet === "equipe" && (
        <Card title={`${equipe.length} personne${equipe.length > 1 ? "s" : ""} dans l'équipe`}>
          <TableShell head={<><Th>Personne</Th><Th>Rôle</Th><Th>Compte</Th><Th>Double sécurité</Th>{isAdmin && <Th>Changer le rôle</Th>}</>}>
            {equipe.map((u) => (
              <tr key={u.id}>
                <Td>
                  <p className="font-semibold">{u.name ?? "—"}{me?.id === u.id && <span className="ml-1.5 font-normal text-muted">(vous)</span>}</p>
                  <p className="text-[0.8125rem] text-muted">{u.email}</p>
                </Td>
                <Td><Badge tone={ROLE[u.role]?.tone ?? "gray"}>{ROLE[u.role]?.l ?? u.role}</Badge></Td>
                <Td className="text-ink-2">{u.status === "ACTIVE" ? "Actif" : u.status === "SUSPENDED" ? "Bloqué" : "E-mail à confirmer"}</Td>
                <Td>
                  {u.twoFactorSecret ? <Badge tone="green">Activée</Badge> : <Badge tone="gray">Non activée</Badge>}
                  {isAdmin && u.twoFactorSecret && u.id !== me?.id && (
                    <div className="mt-2"><ActionButton action={resetTwoFactorAction} fields={{ id: u.id }} label="Téléphone perdu" confirm={`Désactiver la double sécurité de ${u.email} pour qu'il ou elle puisse se reconnecter ?`} /></div>
                  )}
                </Td>
                {isAdmin && <Td><RoleSelect id={u.id} role={u.role} self={me?.id === u.id} /></Td>}
              </tr>
            ))}
          </TableShell>
          {isAdmin && (
            <div className="border-t border-line px-5 py-5">
              <h3 className="font-display text-lg font-bold">Ajouter une personne</h3>
              <p className="mt-0.5 max-w-prose text-sm text-ink-2">Elle doit d&apos;abord avoir un compte sur le site. Un administrateur a accès à tout, comme vous.</p>
              <AddTeamMemberForm />
            </div>
          )}
          <p className="border-t border-line px-5 py-3 text-[0.8125rem] text-muted">
            Choisir « Membre » retire la personne de l&apos;équipe à sa prochaine connexion. La double sécurité (un code sur le téléphone en plus du mot de passe) s&apos;active dans <Link href="/compte/securite" className="font-semibold text-primary-dark underline underline-offset-4">Mon compte, Sécurité</Link>.
          </p>
        </Card>
      )}

      {onglet === "regles" && (
        <div className="space-y-6">
          <Card title="Options">
            <FlagsForm flags={FLAG_SETTINGS.map((f) => ({ key: f.key, label: f.label, hint: f.hint, on: settings[f.key] === "1" }))} canEdit={isAdmin} />
          </Card>
          <Card title="Limites">
            <SettingsForm fields={champs(reglesGenerales)} values={settings} canEdit={isAdmin} note="Laissez vide pour garder la valeur conseillée, affichée en gris." />
          </Card>
          <Card title="Tarifs de l'adhésion">
            <SettingsForm fields={champs(tarifs)} values={settings} canEdit={isAdmin} note="Laissez vide pour garder la valeur conseillée, affichée en gris." />
          </Card>
        </div>
      )}

      {onglet === "technique" && (
        <div className="space-y-6">
          <p className="max-w-prose text-ink-2">Cette page s&apos;adresse à votre développeur. Vous n&apos;avez rien à y faire ; si quelque chose ne marche pas, envoyez-lui une photo de cet écran.</p>
          <Card title="État des services">
            <ul className="divide-y divide-line border-t border-line text-sm">
              {services.map((x) => (
                <li key={x.l} className="flex items-center justify-between gap-4 px-5 py-3">
                  <span>
                    <span className="block font-semibold">{x.l}</span>
                    {x.note && <span className="block text-[0.8125rem] text-muted">{x.note}</span>}
                  </span>
                  {x.etat}
                </li>
              ))}
            </ul>
          </Card>
          {aConfigurer.length > 0 && (
            <Card title={`Reste à brancher (${aConfigurer.length})`}>
              <ul className="divide-y divide-line border-t border-line text-sm">
                {aConfigurer.map((x) => (
                  <li key={x.l} className="px-5 py-3">
                    <span className="block font-semibold">{x.l}</span>
                    <span className="block text-[0.8125rem] text-muted">{x.d}</span>
                  </li>
                ))}
              </ul>
              <p className="border-t border-line px-5 py-3 text-[0.8125rem] text-muted">Les variables d&apos;environnement se gèrent dans Vercel (Settings, Environment Variables).</p>
            </Card>
          )}
        </div>
      )}
    </>
  );
}
