import Link from "next/link";
import Image from "next/image";
import { Bell, CircleUserRound, LogOut, Search, ShieldCheck, Music2, MessageCircle, MessageSquare } from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { logoutAction } from "@/lib/actions/auth";
import { NAV } from "./nav-data";
import { Crumbs, MainNav, MobileMenu } from "./header-extras";
import { MapBand } from "./map-band";
import { LiveTicker } from "./live-ticker";
import { LogoWord } from "./logo-word";
import { AdSlot } from "./ad-slot";
export { AdSlot } from "./ad-slot";
import { mapData, siteCounts } from "@/lib/content";
import { slugify } from "@/lib/slug";
import { typo } from "@/lib/typo";
import { keywordHref } from "@/lib/routes";
import { socialLinks } from "@/lib/settings";

/* Composants de structure partagés par toutes les pages publiques. */

export { NAV };

const STAFF = new Set(["EDITOR", "MODERATOR", "ADMIN"]);

/* `accueil` : la page d'accueil place elle-même le bandeau « En direct » et la carte. */
/* `fil` : nom exact de la page dans le fil d'Ariane (l'adresse, elle, n'a pas d'accents). */
export async function SiteHeader({ accueil = false, fil }: { accueil?: boolean; fil?: string }) {
  const [session, carte, counts] = await Promise.all([auth(), accueil ? null : mapData(), accueil ? null : siteCounts()]);
  const user = session?.user ?? null;
  const nonLus = user ? await db.message.count({ where: { toUserId: user.id, readAt: null } }).catch(() => 0) : 0;
  const isStaff = STAFF.has(user?.role ?? "");
  const icone = "relative flex h-11 w-10 items-center justify-center text-ink-2 hover:text-primary";

  return (
    <>
      <a href="#contenu" className="skip-link">Aller au contenu</a>
      <header className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6 xl:h-[4.5rem]">
          <Link href="/" aria-label="Béninois du Monde, accueil" className="shrink-0">
            <span className="block font-display text-[1.45rem] font-extrabold leading-none text-primary-darker xl:text-[1.6rem]">Béninois</span>
            <LogoWord className="block font-script text-[1.3rem] font-semibold leading-[0.95] text-primary xl:text-[1.4rem]" />
          </Link>

          <MainNav />

          <form action="/recherche" className="hidden max-w-md flex-1 items-center gap-2.5 rounded border border-line bg-paper-2 px-3.5 focus-within:border-primary md:flex xl:hidden">
            <Search aria-hidden className="h-4.5 w-4.5 shrink-0 text-muted" />
            <input type="search" name="q" aria-label="Rechercher sur le site" placeholder="Rechercher sur le site" className="h-11 w-full bg-transparent text-sm placeholder:text-muted focus:outline-none" />
          </form>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Link href="/recherche" aria-label="Rechercher" title="Rechercher" className={`${icone} md:hidden xl:flex`}>
              <Search aria-hidden className="h-5 w-5" />
            </Link>
            {user ? (
              <div className="hidden items-center md:flex">
                {nonLus > 0 && (
                  <Link href="/compte/messages" aria-label={`${nonLus} message${nonLus > 1 ? "s" : ""} non lu${nonLus > 1 ? "s" : ""}`} title="Messages non lus" className={icone}>
                    <MessageSquare aria-hidden className="h-5 w-5" />
                    <span className="absolute right-0 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{nonLus > 9 ? "9+" : nonLus}</span>
                  </Link>
                )}
                {isStaff && (
                  <Link href="/admin" aria-label="Administration" title="Administration" className={icone}>
                    <ShieldCheck aria-hidden className="h-5 w-5" />
                  </Link>
                )}
                <Link href="/compte" title={user.name ?? "Mon espace"} className="flex h-11 items-center gap-2 px-1.5 text-sm font-semibold text-ink hover:text-primary">
                  <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-light font-display text-sm font-bold text-primary-dark">
                    {(user.name ?? user.email ?? "?").charAt(0).toUpperCase()}
                  </span>
                  <span className="whitespace-nowrap">Mon espace</span>
                </Link>
                <form action={logoutAction} className="flex">
                  <button aria-label="Se déconnecter" title="Se déconnecter" className={icone}>
                    <LogOut aria-hidden className="h-5 w-5" />
                  </button>
                </form>
              </div>
            ) : (
              <Link href="/connexion" className="hidden h-11 items-center gap-2 whitespace-nowrap px-1.5 text-sm font-semibold text-ink hover:text-primary md:flex">
                <CircleUserRound aria-hidden className="h-5 w-5 text-muted" />
                Se connecter
              </Link>
            )}
            <Link href="/publier" className="hidden h-11 items-center rounded bg-accent px-5 text-sm font-bold text-ink hover:bg-accent-dark sm:flex">
              Publier
            </Link>
            <MobileMenu user={user ? { name: user.name ?? null, staff: isStaff } : null} />
          </div>
        </div>
      </header>

      {!accueil && <LiveTicker />}
      <Crumbs fil={fil} />
      <span id="contenu" tabIndex={-1} />

      {/* Carte : repliée ailleurs que sur l'accueil */}
      {carte && counts && <MapBand data={carte} membres={counts.members} pays={counts.countries} />}
    </>
  );
}

/* Icônes de marques (retirées de Lucide) — SVG inline, chemins simple-icons. */
type BrandProps = React.SVGProps<SVGSVGElement>;
const ICONS: Record<string, (p: BrandProps) => React.JSX.Element> = {
  get facebook() { return Fb; }, get linkedin() { return Li; }, get instagram() { return Ig; }, get x() { return Xx; }, get youtube() { return Yt; },
  tiktok: (p: BrandProps) => <Music2 aria-hidden className={p.className ?? "h-4 w-4"} />,
  whatsapp: (p: BrandProps) => <MessageCircle aria-hidden className={p.className ?? "h-4 w-4"} />,
};

const Fb = (p: BrandProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="17" height="17" aria-hidden {...p}>
    <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.09 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.7 4.53-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.09 24 18.1 24 12.07Z" />
  </svg>
);
const Li = (p: BrandProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16" aria-hidden {...p}>
    <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.55V9h3.57v11.45Z" />
  </svg>
);
const Ig = (p: BrandProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="17" height="17" aria-hidden {...p}>
    <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.72 3.72 0 0 1-1.38-.9 3.72 3.72 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23-.06-1.27-.07-1.65-.07-4.85s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41 1.27-.06 1.65-.07 4.85-.07ZM12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63c-.79.3-1.46.72-2.13 1.38A5.9 5.9 0 0 0 .63 4.14C.33 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.3.79.72 1.46 1.38 2.13a5.9 5.9 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56 1.28.06 1.69.07 4.95.07s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.9 5.9 0 0 0 2.13-1.38 5.9 5.9 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.9 5.9 0 0 0-1.38-2.13A5.9 5.9 0 0 0 19.86.63c-.76-.3-1.64-.5-2.91-.56C15.67.01 15.26 0 12 0Zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm7.85-10.4a1.44 1.44 0 1 1-2.88 0 1.44 1.44 0 0 1 2.88 0Z" />
  </svg>
);
const Xx = (p: BrandProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="15" height="15" aria-hidden {...p}>
    <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.58-6.64 7.58H.47l8.6-9.83L0 1.15h7.59l5.24 6.93 6.07-6.93Zm-1.29 19.5h2.04L6.49 3.24H4.3L17.61 20.65Z" />
  </svg>
);
const Yt = (p: BrandProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden {...p}>
    <path d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z" />
  </svg>
);

/* Cinq colonnes : c'est ce qui tient sur une seule rangée dès 1024 px. */
const SITEMAP: { title: string; href: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Magazine",
    href: "/magazine",
    links: [
      { label: "Tous les articles", href: "/magazine" },
      { label: "Béninois qui comptent", href: "/magazine/beninois-qui-comptent" },
      { label: "Retour au pays", href: "/retour-au-pays" },
    ],
  },
  {
    title: "Communauté",
    href: "/communaute",
    links: [
      { label: "Membres", href: "/communaute/membres" },
      { label: "Entreprises", href: "/communaute/entreprises" },
      { label: "Associations", href: "/communaute/associations" },
      { label: "Artistes / groupes", href: "/communaute/artistes" },
      { label: "Compétences de la diaspora", href: "/communaute/competences" },
      { label: "Anciens élèves & promotions", href: "/communaute/anciens" },
      { label: "La diaspora par pays", href: "/pays" },
      { label: "La diaspora en chiffres", href: "/chiffres" },
    ],
  },
  {
    title: "Emploi & stages",
    href: "/emploi",
    links: [
      { label: "Offres d'emploi", href: "/emploi" },
      { label: "Espace recruteur", href: "/emploi/recruteurs" },
      { label: "Déposer une offre", href: "/publier?type=JOB" },
    ],
  },
  {
    title: "Sorties & adresses",
    href: "/agenda",
    links: [
      { label: "Agenda", href: "/agenda" },
      { label: "Bonnes adresses", href: "/adresses" },
      { label: "Bons plans", href: "/bons-plans" },
    ],
  },
  {
    title: "Pratique",
    href: "/annonces",
    links: [
      { label: "Alertes par e-mail", href: "/compte/alertes" },
      { label: "Petites annonces", href: "/annonces" },
      { label: "Entraide : chercher / trouver", href: "/pratique/chercher-trouver" },
      { label: "Guides de démarches", href: "/pratique/demarches" },
      { label: "Accueil & hébergement", href: "/pratique/accueil" },
      { label: "Newsletter", href: "/newsletter" },
      { label: "Mémoire & racines", href: "/memoire" },
      { label: "English", href: "/en/roots" },
    ],
  },
];

/* Bas de page façon modèle : bannière pub + photo panoramique pleine largeur
   qui plonge dans le footer. Visuel fourni par Josué (27/10/2026) : fresque
   murale de la diaspora, image générée, bande 3840×1440. Pas de crédit requis. */
function BottomPageBox() {
  return (
    <div className="relative">
      <div className="relative z-10 mx-auto hidden max-w-[1002px] px-4 md:block">
        <AdSlot slot="BOTTOM" />
      </div>
      <div className="relative h-[200px] w-full md:-mt-24 md:h-[420px]">
        <Image
          src="/images/fresque-diaspora.jpg"
          alt="Fresque murale : des femmes et des hommes de la diaspora, bras dessus bras dessous, devant un globe tenu par un poing aux couleurs de l'Afrique"
          fill
          sizes="100vw"
          quality={80}
          className="object-cover object-[50%_45%]"
        />
      </div>
    </div>
  );
}

/* `fresque={false}` : l'accueil ouvre déjà sur la fresque, le pied de page ne la répète pas. */
export async function SiteFooter({ fresque = true }: { fresque?: boolean }) {
  const socials = await socialLinks();
  return (
    <footer className={fresque ? "mt-16" : ""}>
      {fresque && <BottomPageBox />}
      <div className={`wax-bg-soft bg-primary-darker text-white ${fresque ? "" : "border-t border-white/20"}`}>
      <div className="mx-auto w-full max-w-[100rem] px-6 pb-10 pt-14 lg:px-10 xl:pb-8">
        {/* Rangée 1 : identité | plan du site */}
        <div className="grid gap-12 xl:grid-cols-[17rem_minmax(0,1fr)] xl:gap-14">
          <div className="lg:max-xl:flex lg:max-xl:items-center lg:max-xl:justify-between lg:max-xl:gap-8">
            <Link href="/" className="inline-block">
              <span className="block font-display text-[1.6rem] font-extrabold leading-none">
                Béninois
              </span>
              <span className="block font-script text-[1.5rem] leading-none text-accent">
                du Monde
              </span>
              <span className="mt-2 block whitespace-nowrap text-[0.65rem] uppercase tracking-[0.17em] text-white/70">
                Le réseau de la diaspora béninoise
              </span>
            </Link>

            <ul className="mt-7 flex items-center gap-3 lg:max-xl:mt-0">
              {socials.filter((s) => !["tiktok", "whatsapp"].includes(s.key) || s.url).map((s) => (
                <li key={s.label}>
                  <a
                    href={s.url || "/contact"}
                    target={s.url ? "_blank" : undefined}
                    rel={s.url ? "noopener" : undefined}
                    title={s.url ? s.label : `${s.label} : page en cours d'ouverture, écrivez-nous`}
                    aria-label={s.label}
                    className="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 transition-colors hover:bg-accent hover:text-ink"
                  >
                    {ICONS[s.key]?.({})}
                  </a>
                </li>
              ))}
            </ul>

            <Link
              href="/compte/alertes"
              className="mt-6 inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-accent lg:max-xl:mt-0 px-4 py-2.5 text-xs font-bold tracking-wider text-ink hover:bg-accent-dark"
            >
              <Bell aria-hidden className="h-4 w-4" /> Gérer mes alertes
            </Link>
          </div>

          <nav
            aria-label="Plan du site"
            className="hidden grid-cols-3 gap-x-6 gap-y-10 sm:grid lg:grid-cols-[repeat(5,auto)] lg:justify-between"
          >
            {SITEMAP.map((col) => (
              <div key={col.title}>
                <Link
                  href={col.href}
                  className="inline-block whitespace-nowrap border-b-2 border-accent pb-1.5 text-[0.8rem] font-bold tracking-[0.12em] text-white hover:text-accent"
                >
                  {col.title}
                </Link>
                {col.links.length > 0 && (
                  <ul className="mt-4 space-y-2.5 text-[0.9rem] leading-snug">
                    {col.links.map((l) => (
                      <li key={l.label}>
                        <Link
                          href={l.href}
                          className="whitespace-nowrap text-white/80 transition-colors hover:text-accent"
                        >
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </nav>
        </div>

        {/* Séparateur */}
        <div className="my-10 h-px w-full bg-white/10 xl:mb-8" />

        {/* Rangée 2 : partenaires | liens institutionnels */}
        <div className="grid items-start gap-10 xl:grid-cols-[17rem_minmax(0,1fr)] xl:items-center xl:gap-14">
          <div className="lg:max-xl:order-2 lg:max-xl:flex lg:max-xl:items-center lg:max-xl:gap-6">
            <p className="text-[0.68rem] font-extrabold tracking-[0.2em] text-accent">Partenaire officiel</p>
            <Link href="/hcbe" className="mt-3 inline-block shrink-0 bg-white p-3 lg:max-xl:mt-0 transition hover:bg-paper-2" aria-label="Le HCBE, partenaire officiel de Béninois du Monde">
              <Image src="/images/logo-hcbe.png" alt="Haut Conseil des Béninois de l'Extérieur" width={240} height={85} className="h-auto w-[240px]" />
            </Link>
            <p className="mt-3 max-w-[280px] text-xs leading-relaxed text-white/70 lg:max-xl:mt-0 xl:hidden">
              Le Haut Conseil des Béninois de l&apos;Extérieur, partenaire officiel de Béninois du Monde.
            </p>
          </div>

          <div>
            <ul className="flex flex-wrap gap-x-9 gap-y-3 text-[0.9rem] font-semibold lg:flex-nowrap lg:justify-between lg:gap-x-3">
              {[
                { label: "Contact", href: "/contact" },
                { label: "Newsletter", href: "/newsletter" },
                { label: "Annonceurs", href: "/annonceurs" },
                { label: "Espace recruteur", href: "/emploi/recruteurs" },
                { label: "Le HCBE", href: "/hcbe" },
                { label: "Mentions légales", href: "/legal/mentions-legales" },
                { label: "Confidentialité", href: "/legal/confidentialite" },
                { label: "CGU", href: "/legal/cgu" },
                { label: "Crédits photo", href: "/legal/mentions-legales#credits-photo" },
              ].map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="whitespace-nowrap text-white/80 transition-colors hover:text-accent">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Dernière bande, sur toute la largeur : droits à gauche, signature du créateur à droite. */}
      <div className="border-t border-white/10 bg-black/25">
        <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-x-8 gap-y-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <p className="text-xs tracking-wide text-white/70">
            © {new Date().getFullYear()} Béninois du Monde — HCBE. Tous droits réservés.
          </p>
          {/* Logo noir, passé en blanc sur le fond vert. */}
          <a
            href="https://tip-top-media.com/"
            target="_blank"
            rel="noopener"
            aria-label="Site créé par Tip Top Media (nouvelle fenêtre)"
            className="group inline-flex min-h-11 shrink-0 items-center gap-3 self-start whitespace-nowrap text-xs tracking-wide text-white/70 transition-colors hover:text-accent sm:self-auto"
          >
            Site créé par
            <Image
              src="/pub/tip-top-logo.png"
              alt=""
              width={615}
              height={168}
              sizes="118px"
              className="h-8 w-auto opacity-90 invert transition-opacity group-hover:opacity-100"
            />
          </a>
        </div>
      </div>
      </div>
      <div className="tricolor" aria-hidden />
    </footer>
  );
}

/* Pas d'espace après une apostrophe ou un trait d'union : « Offres d'emploi », « Qui sommes-nous ». */
const joint = (pre: string) => (/['’-]$/.test(pre) ? "" : " ");

export function SectionTitle({ pre, em, href, voir = "Tout voir" }: { pre: string; em: string; href?: string; voir?: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
      <h2 className="section-title text-2xl sm:text-3xl">
        {pre}{joint(pre)}<em>{typo(em)}</em>
      </h2>
      {href && (
        <Link href={href} className="inline-flex min-h-11 items-center whitespace-nowrap font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
          {voir}
        </Link>
      )}
    </div>
  );
}

export function AlertsBox({ keywords = [] }: { keywords?: string[] }) {
  return (
    <div className="bg-primary-faint p-6">
      <h3 className="section-title text-xl">
        Être <em>prévenu</em>
      </h3>
      <p className="mt-2 text-ink-2">
        Recevez par e-mail les offres, articles et événements qui correspondent à vos mots-clés.
      </p>
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {keywords.map((k) => (
          <span key={k} className="whitespace-nowrap rounded-full bg-paper px-3 py-1 text-sm font-semibold text-primary-dark">
            {k}
          </span>
        ))}
      </div>
      <Link href="/compte/alertes" className="mt-4 block w-full rounded bg-primary px-4 py-3 text-center text-[0.95rem] font-bold text-white hover:bg-primary-dark">
        Créer une alerte
      </Link>
    </div>
  );
}

export function KeywordChips({ keywords }: { keywords: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {keywords.map((k) => (
        <Link
          key={k}
          href={keywordHref(slugify(k))}
          className="whitespace-nowrap rounded-full bg-primary-light px-3.5 py-1.5 text-sm font-semibold text-primary-dark hover:bg-primary hover:text-white"
        >
          {k}
        </Link>
      ))}
    </div>
  );
}

/* Commutateur FR | EN pour les rubriques traduites (Racines / Roots), posé sur le bandeau. */
export function LangSwitch({ fr, en, current }: { fr: string; en: string; current: "fr" | "en" }) {
  const on = "bg-current/15 px-4 py-2.5";
  const off = "px-4 py-2.5 underline decoration-2 underline-offset-4 hover:no-underline";
  return (
    <span className="inline-flex items-center overflow-hidden rounded border-2 border-current/60 text-[0.95rem] font-bold">
      <Link href={fr} lang="fr" aria-current={current === "fr" ? "page" : undefined} className={current === "fr" ? on : off}>
        FR
      </Link>
      <Link href={en} lang="en" aria-current={current === "en" ? "page" : undefined} className={current === "en" ? on : off}>
        EN
      </Link>
    </span>
  );
}

/* Bandeau de rubrique. Vert profond partout ; jaune pour Mémoire & racines, comme sur l'accueil. */
export function PageBanner({
  pre,
  em,
  desc,
  ton = "vert",
  children,
}: {
  pre: string;
  em: string;
  desc?: string;
  ton?: "vert" | "jaune";
  children?: React.ReactNode;
}) {
  const jaune = ton === "jaune";
  return (
    <div className={jaune ? "wax-bg-jaune bg-accent text-ink" : "wax-bg bg-primary-darker text-white"}>
      <div className="mx-auto max-w-6xl px-4 py-9 sm:py-12 lg:py-14">
        <h1 className="section-title text-4xl sm:text-5xl">
          {typo(pre)}{joint(pre)}<em className={jaune ? "!text-primary-darker" : "!text-accent"}>{typo(em)}</em>
        </h1>
        {desc && <p className={`mt-4 max-w-2xl text-pretty text-lg leading-relaxed ${jaune ? "" : "text-white/90"}`}>{desc}</p>}
        {children && <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>}
      </div>
    </div>
  );
}
