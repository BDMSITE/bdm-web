import { estTermine } from "@/lib/temps";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import type { ContentFull } from "@/lib/content";
import { DocumentPdf } from "@/components/site/document-pdf";
import { CONTENT_LABEL, contentHref, keywordHref } from "@/lib/routes";
import { RelayForm, ApplyForm } from "@/components/site/relay-form";
import { ReportButton } from "@/components/site/report-button";
import { LienProfil } from "@/components/site/lien-profil";
import type { ProfilLien } from "@/lib/profil-public";
import { ShareButtons } from "@/components/site/share-buttons";
import { RsvpButton } from "@/components/site/rsvp-button";
import { SITE_URL } from "@/lib/site-url";
import { typo } from "@/lib/typo";
import { fmtDate } from "@/lib/dates";
import { decouperLiens } from "@/lib/liens";
import { fmtEventDate, fmtEventPeriode, fmtCotonou, googleCalendarUrl } from "@/lib/temps";
import { FavoriteButton } from "@/components/site/favorite-button";
import { HELP_KIND_LABEL, HELP_KIND_SHORT } from "@/lib/entraide";
import { RecommendationsBlock, type RecoItem } from "@/components/site/recommendations";
import type { MyReco } from "@/components/site/recommend";
import { SaveOfflineButton } from "@/components/site/offline";

export type Viewer = { id: string; cvUrl: string | null; favori: boolean; going?: boolean; adherent?: boolean; equipe?: boolean } | null;

/* Briques d'affichage des contenus réels : carte, liste, fiche, état vide.
   Pas d'image = pas de bloc image (aucun faux « photo »). */

export { fmtDate };

export function EmptyState({ title, text, href, cta }: { title: string; text: string; href?: string; cta?: string }) {
  return (
    <div className="bg-paper-2 px-6 py-10 sm:px-10">
      <p className="text-balance font-display text-2xl font-extrabold leading-tight">{typo(title)}</p>
      <p className="mt-3 max-w-xl text-pretty leading-relaxed text-ink-2">{text}</p>
      {href && cta && (
        <Link href={href} className="mt-6 inline-flex min-h-12 items-center rounded bg-primary px-6 font-bold text-white hover:bg-primary-dark">
          {cta}
        </Link>
      )}
    </div>
  );
}

export function contentMeta(item: ContentFull): string[] {
  const lieu = [item.city, item.country].filter(Boolean).join(" · ");
  const m: string[] = [];
  if (item.event) m.push(fmtEventPeriode(item.event.startsAt, item.event.endsAt, item.event.timezone));
  if (item.job) m.push(item.job.contractType);
  if (item.place) m.push(item.place.category);
  if (item.classified) m.push(item.classified.category + (item.classified.price ? ` · ${item.classified.price}` : ""));
  if (item.deal?.validTo) m.push(`jusqu'au ${fmtDate(item.deal.validTo)}`);
  if (item.help) m.push(`${HELP_KIND_SHORT[item.help.kind]} · ${item.help.category}`);
  if (lieu) m.push(lieu);
  return m;
}

/* Petite carte : « à voir aussi », accueil, pages qui mélangent les rubriques. */
export function ContentCard({ item, compact = false, label = true }: { item: ContentFull; compact?: boolean; label?: boolean }) {
  return (
    <article className="group relative flex flex-col bg-paper-2 transition-colors hover:bg-primary-faint">
      {!compact && item.cover && (
        <div className="relative aspect-[16/10] overflow-hidden bg-line">
          <Image src={item.cover} alt="" fill unoptimized sizes="(min-width: 1024px) 33vw, 100vw" className="photo-cadree" />
        </div>
      )}
      <div className="p-5">
        <h3 className="text-balance font-display text-lg font-bold leading-snug group-hover:text-primary-dark">
          <Link href={contentHref(item.type, item.slug)} className="after:absolute after:inset-0">{typo(item.title)}</Link>
        </h3>
        {!compact && item.excerpt && <p className="mt-2 line-clamp-3 leading-relaxed text-ink-2">{typo(item.excerpt)}</p>}
        <p className="card-location mt-2.5">
          {item.help?.urgent && <strong className="mr-2 text-danger">Urgent</strong>}
          {[...(label ? [CONTENT_LABEL[item.type]] : []), ...contentMeta(item)].join(" · ")}
        </p>
      </div>
    </article>
  );
}

/* Jour et mois d'un événement, dans son fuseau. */
function DateBlock({ date, tz }: { date: Date; tz?: string | null }) {
  const f = (o: Intl.DateTimeFormatOptions) => date.toLocaleDateString("fr-FR", { ...o, timeZone: tz ?? undefined });
  return (
    <span aria-hidden className="flex w-16 shrink-0 flex-col items-center bg-accent py-2 leading-none text-ink">
      <span className="font-display text-3xl font-extrabold">{f({ day: "numeric" })}</span>
      <span className="mt-1 text-sm font-bold">{f({ month: "short" })}</span>
    </span>
  );
}

/* Ligne de liste : tout le bloc est cliquable, l'image n'apparaît que si elle existe. */
function ContentRow({ item, label, serre }: { item: ContentFull; label: boolean; serre: boolean }) {
  return (
    <li className="group relative flex items-start gap-5 border-b border-line py-6">
      {item.event && <DateBlock date={item.event.startsAt} tz={item.event.timezone} />}
      <div className="min-w-0 flex-1">
        <h3 className={`text-balance break-words font-display font-extrabold leading-snug group-hover:text-primary ${serre ? "text-lg" : "text-xl sm:text-2xl"}`}>
          <Link href={contentHref(item.type, item.slug)} className="after:absolute after:inset-0">{typo(item.title)}</Link>
        </h3>
        {item.excerpt && <p className="mt-2 line-clamp-2 max-w-[65ch] leading-relaxed text-ink-2">{typo(item.excerpt)}</p>}
        <p className="card-location mt-2.5">
          {item.help?.urgent && <strong className="mr-2 text-danger">Urgent</strong>}
          {[...(label ? [CONTENT_LABEL[item.type]] : []), ...contentMeta(item)].join(" · ")}
        </p>
      </div>
      {item.cover ? (
        <div className={`relative aspect-[4/3] shrink-0 overflow-hidden bg-line ${serre ? "w-24" : "w-28 sm:w-44"}`}>
          <Image src={item.cover} alt="" fill unoptimized sizes="176px" className="photo-cadree" />
        </div>
      ) : (
        <ArrowRight aria-hidden className="mt-1.5 hidden h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1 motion-reduce:transition-none sm:block" />
      )}
    </li>
  );
}

export function ContentList({ items, empty, cols = 1 }: { items: ContentFull[]; empty: { title: string; text: string; href?: string; cta?: string }; cols?: 1 | 2 }) {
  if (items.length === 0) return <EmptyState {...empty} />;
  /* Le type n'est écrit que si la liste mélange plusieurs types. */
  const label = new Set(items.map((i) => i.type)).size > 1;
  const deux = cols === 2 && items.length > 1;
  return (
    <ul className={`border-t border-line ${deux ? "grid gap-x-12 md:grid-cols-2" : ""}`}>
      {items.map((it) => <ContentRow key={it.id} item={it} label={label} serre={deux} />)}
    </ul>
  );
}

const LIEN_TEXTE = "break-words font-semibold text-primary-dark underline underline-offset-4 hover:text-primary";

/* Les liens d'un texte sont cliquables. Vers un autre site : nouvel onglet, et `nofollow ugc` car
   les membres publient sans relecture. Les e-mails ne le sont que dans les textes de l'équipe. */
function TexteAvecLiens({ texte, emails }: { texte: string; emails: boolean }) {
  return decouperLiens(texte, { emails }).map((m, i) =>
    m.type === "texte" ? m.texte
      : m.type === "email" ? <a key={i} href={m.href} className={LIEN_TEXTE}>{m.texte}</a>
        : m.interne ? <a key={i} href={m.href} className={LIEN_TEXTE}>{m.texte}</a>
          : <a key={i} href={m.href} target="_blank" rel="noopener nofollow ugc" className={LIEN_TEXTE}>{m.texte}<span className="sr-only"> (nouvel onglet)</span></a>,
  );
}

/* `**mot**` s'affiche en gras ; des étoiles sans leur paire sont retirées. Un morceau sur deux est en gras. */
function TexteMisEnForme({ texte, emails }: { texte: string; emails: boolean }) {
  return texte.split(/\*\*([^*]+)\*\*/).map((t, i) => {
    const contenu = <TexteAvecLiens key={i} texte={t.replace(/\*\*/g, "")} emails={emails} />;
    return i % 2 ? <strong key={i} className="font-bold">{contenu}</strong> : contenu;
  });
}

/* Un bloc = un paragraphe, ou une liste pour les lignes qui commencent par un tiret. */
const PUCE = /^\s*[-•]\s+/;
function decouperBlocs(texte: string) {
  const blocs: { liste: boolean; lignes: string[] }[] = [];
  for (const partie of typo(texte).split(/(?:\r?\n){2,}/)) {
    let bloc: (typeof blocs)[number] | null = null;
    for (const ligne of partie.split(/\r?\n/)) {
      const liste = PUCE.test(ligne);
      if (!bloc || bloc.liste !== liste) blocs.push((bloc = { liste, lignes: [] }));
      bloc.lignes.push(liste ? ligne.replace(PUCE, "") : ligne);
    }
  }
  return blocs;
}

function Body({ text, emails = false }: { text: string; emails?: boolean }) {
  return (
    <div className="mt-8 max-w-[68ch] space-y-5 text-pretty text-lg leading-[1.75]">
      {decouperBlocs(text).map((b, i) =>
        b.liste ? (
          <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-primary">
            {b.lignes.map((l, j) => <li key={j}><TexteMisEnForme texte={l} emails={emails} /></li>)}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-line"><TexteMisEnForme texte={b.lignes.join("\n")} emails={emails} /></p>
        ),
      )}
    </div>
  );
}

function Details({ item, codeReserve = false }: { item: ContentFull; codeReserve?: boolean }) {
  const rows: [string, string | null | undefined][] = [];
  if (item.job) rows.push(["Contrat", item.job.contractType], ["Rémunération", item.job.salary]);
  if (item.event) {
    const cotonou = fmtCotonou(item.event.startsAt, item.event.timezone);
    rows.push(
      ["Date", `${fmtEventDate(item.event.startsAt, item.event.timezone)}${cotonou ? ` · ${cotonou}` : ""}`],
      ["Fin", item.event.endsAt ? fmtEventDate(item.event.endsAt, item.event.timezone) : null],
      ["Lieu", item.event.isOnline ? "En ligne" : item.event.venue],
      ["Catégorie", item.event.category],
    );
  }
  if (item.place) rows.push(["Catégorie", item.place.category], ["Adresse", item.place.address], ["Horaires", item.place.hours], ["Téléphone", item.place.phone], ["Vérification", item.place.verified ? "Informations vérifiées par l'équipe" : null]);
  if (item.classified) rows.push(["Catégorie", item.classified.category], ["Prix", item.classified.price]);
  if (item.deal) rows.push(["Code", item.deal.promoCode ? (codeReserve ? "Réservé aux adhérents du HCBE" : item.deal.promoCode) : null], ["Conditions", item.deal.conditions], ["Valable jusqu'au", item.deal.validTo ? fmtDate(item.deal.validTo) : null]);
  if (item.help) rows.push(["Entraide", HELP_KIND_LABEL[item.help.kind]], ["Catégorie", item.help.category], ["Urgence", item.help.urgent ? "Demande urgente" : null]);
  /* Un simple lieu ne mérite pas un encadré : il est déjà écrit sous le titre. */
  if (rows.length === 0) return null;
  const lieu = [item.city, item.country].filter(Boolean).join(", ");
  if (lieu) rows.push(["Localisation", lieu]);
  const shown = rows.filter(([, v]) => v);
  if (shown.length === 0) return null;
  return (
    <dl className="mt-8 grid gap-x-10 gap-y-5 bg-paper-2 p-6 sm:grid-cols-2">
      {shown.map(([k, v]) => (
        <div key={k}>
          <dt className="text-sm font-semibold text-muted">{k}</dt>
          <dd className="mt-0.5 text-lg font-bold leading-snug">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ContentDetail({ item, related, viewer = null, rsvpCount = 0, participants = [], recommendations = [], myReco = null, codeReserve = false }: { item: ContentFull; related: ContentFull[]; viewer?: Viewer; rsvpCount?: number; participants?: ProfilLien[]; recommendations?: RecoItem[]; myReco?: MyReco; codeReserve?: boolean }) {
  const owner = item.ownerProfile;
  const isJob = item.type === "JOB" || item.type === "INTERNSHIP";
  const termine = Boolean(item.event && estTermine(item.event));
  const parLien = isJob && item.job?.applyMode === "link" && Boolean(item.job.applyTarget);
  const isGuide = (item.type === "ARTICLE" || item.type === "MEMBER_ARTICLE") && item.keywords.some((k) => k.keyword.slug === "demarches");
  const cta =
    item.type === "JOB" || item.type === "INTERNSHIP" ? "Postuler" :
    item.type === "EVENT" ? (termine ? null : "Contacter l'organisateur") :
    item.type === "HELP_REQUEST" ? (item.help?.kind === "OFFER" ? "Demander cette aide" : "Proposer mon aide") :
    item.type === "CLASSIFIED" ? "Répondre à l'annonce" :
    item.type === "PLACE" ? "Signaler une erreur" : null;

  return (
    <article className="min-w-0">
      <div className="flex items-start gap-5">
        {item.event && <DateBlock date={item.event.startsAt} tz={item.event.timezone} />}
        <h1 className="min-w-0 text-balance break-words font-display text-3xl font-extrabold leading-[1.12] tracking-tight sm:text-4xl lg:text-5xl">{typo(item.title)}</h1>
      </div>
      {item.excerpt && <p className="mt-5 max-w-[60ch] text-pretty text-xl leading-relaxed text-ink-2">{typo(item.excerpt)}</p>}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y border-line py-3">
        <p className="card-location">
          {item.help?.urgent && <strong className="mr-2 text-danger">Urgent</strong>}
          {CONTENT_LABEL[item.type]}
          {owner && <> par <LienProfil p={owner} className="font-bold text-primary underline underline-offset-4" /></>}
          {item.publishedAt && <>, publié le {fmtDate(item.publishedAt)}</>}
          {(item.city || item.country) && <>, {[item.city, item.country].filter(Boolean).join(", ")}</>}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {isGuide && <SaveOfflineButton title={item.title} />}
          <ShareButtons url={`${SITE_URL}${contentHref(item.type, item.slug)}`} title={item.title} compact />
          {viewer && <FavoriteButton contentId={item.id} initial={viewer.favori} compact />}
        </div>
      </div>

      {item.cover && (
        /* Image entière : une affiche en hauteur perdrait son titre et sa date si on la recadrait. */
        <figure className="mt-8">
          <div className="flex min-h-48 items-center justify-center bg-paper-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- dimensions inconnues, fichier déjà réduit au dépôt */}
            <img src={item.cover} alt="" className="max-h-[42rem] w-auto max-w-full" />
          </div>
          {item.coverCredit && (
            <figcaption className="mt-2 break-words text-sm text-muted">
              Photo : {item.coverSource ? <a href={item.coverSource} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-primary">{item.coverCredit}</a> : item.coverCredit}
            </figcaption>
          )}
        </figure>
      )}

      <Details item={item} codeReserve={codeReserve} />
      {codeReserve && item.deal?.promoCode && (
        <p className="mt-3 bg-accent-light p-4">
          Le code de ce bon plan est réservé aux <strong>adhérents du HCBE</strong>.{" "}
          <Link href={viewer ? "/compte/adhesion" : "/connexion?callbackUrl=/compte/adhesion"} className="font-bold text-primary hover:underline">{viewer ? "Adhérer (20 €/an)" : "Se connecter puis adhérer"}</Link>
        </p>
      )}
      {termine && <p role="note" className="mt-4 bg-accent-light p-4 font-bold">Cet événement est terminé.</p>}
      {item.event && !termine && (
        <div className="mt-4 bg-paper-2 p-6">
          <RsvpButton contentId={item.id} retour={contentHref(item.type, item.slug)} going={Boolean(viewer?.going)} count={rsvpCount} connected={Boolean(viewer)} />
          {participants.length > 0 && (
            <p className="mt-3 text-xs text-ink-2">
              <span className="font-bold">Participants annoncés (visible par l&apos;organisateur) :</span>{" "}
              {participants.map((p, i) => <span key={p.slug}>{i > 0 && ", "}<LienProfil p={p} className="text-primary hover:underline" /></span>)}
            </p>
          )}
        </div>
      )}
      {item.event && !termine && (
        <div className="mt-4 flex flex-wrap gap-3">
          <a href={`/agenda/${item.slug}/ical`} className="inline-flex min-h-11 items-center rounded border-2 border-primary px-4 font-bold text-primary hover:bg-primary hover:text-white">Ajouter à mon agenda (.ics)</a>
          <a
            href={googleCalendarUrl({ title: item.title, description: item.excerpt ?? undefined, location: item.event.isOnline ? "En ligne" : [item.event.venue, item.city, item.country].filter(Boolean).join(", "), url: `${SITE_URL}${contentHref(item.type, item.slug)}`, startsAt: item.event.startsAt, endsAt: item.event.endsAt, timezone: item.event.timezone })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded border-2 border-line px-4 font-bold text-ink-2 hover:border-primary hover:text-primary"
          >
            Google Agenda
          </a>
          {item.event.ticketUrl && (
            <a href={item.event.ticketUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded bg-accent px-4 font-bold text-ink hover:bg-accent-dark">Billetterie</a>
          )}
        </div>
      )}
      {item.body && <Body text={item.body} emails={item.type === "ARTICLE"} />}
      {item.document && <DocumentPdf key={item.document} url={item.document} titre={typo(item.documentTitle ?? "Document")} taille={item.documentSize} />}

      {cta && (
        <div className="mt-10 bg-primary-faint p-6 sm:p-8">
          <h2 className="font-display text-2xl font-extrabold">{cta}</h2>
          {/* Candidature chez le recruteur : ouverte à tous, rien ne passe par le site. */}
          {parLien ? (
            <>
              <p className="mt-2 max-w-[60ch] leading-relaxed text-ink-2">La candidature se fait sur le site du recruteur.</p>
              <a href={item.job!.applyTarget!} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Postuler sur le site du recruteur</a>
            </>
          ) : !viewer ? (
            <>
              <p className="mt-2 max-w-[60ch] leading-relaxed text-ink-2">Le contact passe par un formulaire relais : votre e-mail n&apos;est jamais affiché. Réservé aux membres connectés.</p>
              <Link href={`/connexion?callbackUrl=${encodeURIComponent(contentHref(item.type, item.slug))}`} className="mt-3 inline-block whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Se connecter pour continuer
              </Link>
            </>
          ) : !owner && isJob ? (
            <div className="mt-3"><ApplyForm contentId={item.id} cvUrl={viewer.cvUrl} parEmail /></div>
          ) : !owner ? (
            <p className="mt-2 max-w-[60ch] leading-relaxed text-ink-2">Ce contenu a été publié par la rédaction : utilisez le <Link href={`/contact?sujet=${encodeURIComponent("Question générale")}`} className="font-bold text-primary hover:underline">formulaire de contact</Link> en indiquant « {item.title} ».</p>
          ) : isJob ? (
            <div className="mt-3"><ApplyForm contentId={item.id} cvUrl={viewer.cvUrl} /></div>
          ) : (
            <div className="mt-3"><RelayForm contentId={item.id} label={cta} placeholder={`Votre message à ${owner.displayName}…`} /></div>
          )}
        </div>
      )}

      {item.type === "HELP_REQUEST" && item.help?.kind === "NEED" && (
        <p className="mt-5 max-w-[60ch] leading-relaxed text-ink-2">
          Vous habitez {item.city ?? "près d'ici"} ? <Link href="/compte/alertes#entraide" className="font-bold text-primary hover:underline">Devenez volontaire</Link> pour être prévenu·e par e-mail des prochains besoins d&apos;entraide dans votre ville.
        </p>
      )}

      {item.type === "PLACE" && (
        <div className="mt-8">
          <RecommendationsBlock
            items={recommendations}
            contentId={item.id}
            retour={contentHref(item.type, item.slug)}
            mine={myReco}
            viewerConnected={Boolean(viewer)}
            canRecommend={!viewer || owner?.user.id !== viewer.id}
            cible="cette adresse"
          />
        </div>
      )}

      {item.keywords.length > 0 && (
        <div className="mt-8 border-t border-line pt-6">
          <h2 className="mb-3 font-display text-lg font-bold">Sur le même sujet</h2>
          <div className="flex flex-wrap gap-2">
            {item.keywords.map((k) => (
              <Link key={k.keywordId} href={keywordHref(k.keyword.slug)} className="whitespace-nowrap rounded-full bg-primary-light px-3.5 py-1.5 text-sm font-semibold text-primary-dark hover:bg-primary hover:text-white">
                {k.keyword.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        {viewer?.equipe && <Link href={`/admin/moderation?id=${item.id}`} className="inline-flex min-h-10 items-center text-sm font-bold text-primary-dark underline underline-offset-4 hover:text-primary">Modérer cette publication</Link>}
        <ReportButton contentId={item.id} connected={Boolean(viewer)} loginHref={`/connexion?callbackUrl=${encodeURIComponent(contentHref(item.type, item.slug))}`} />
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="section-title mb-5 text-2xl">À voir <em>aussi</em></h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {related.map((r) => <ContentCard key={r.id} item={r} compact />)}
          </div>
        </section>
      )}
    </article>
  );
}
