import { Resend } from "resend";
import { enPays } from "./pays";
import { SITE_URL } from "./site-url";
import { slugify } from "./slug";
import { fmtEventDate, fmtCotonou } from "./temps";

/* E-mails transactionnels. Fournisseur choisi par la clé présente :
   BREVO_API_KEY (gratuit, envoie sans domaine) > RESEND_API_KEY > console (dev).
   Sans clé, le message est affiché dans la console du serveur au lieu d'être envoyé.

   Tous les messages passent par le même gabarit (`layout`) : bande tricolore,
   fresque de la diaspora, titre Fraunces (Georgia en repli), bouton vert à angles
   droits, pied « Partenaire officiel du HCBE ». Texte brut fourni en parallèle. */

const FROM = process.env.EMAIL_FROM ?? "Béninois du Monde <no-reply@localhost>";

function parseFrom(from: string) {
  const m = from.match(/^(.*?)\s*<([^>]+)>$/);
  return m ? { name: m[1].trim(), email: m[2] } : { name: "Béninois du Monde", email: from };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

/* ---------- Gabarit ---------- */

type Mail = {
  /** Texte affiché par les messageries sous l'objet, avant ouverture. */
  preheader: string;
  /** Petite surligne au-dessus du titre (« Connexion », « Bienvenue »…). */
  eyebrow: string;
  title: string;
  /** Paragraphes HTML déjà échappés (une entrée = un <p>). */
  paragraphs: string[];
  cta?: { label: string; url: string };
  /** Bloc mis en avant sous le bouton (citation, liste…), HTML déjà échappé. */
  panel?: string;
  /** Petite ligne grise en bas du corps (validité, « ignorez ce message »…). */
  footnote?: string;
  /** Afficher le bloc mis en avant avant le bouton (message reçu, liste d'alertes). */
  panelFirst?: boolean;
};

const GREEN = "#008751";
const INK = "#1b1f1d";
const INK_2 = "#5b625e";
const LINE = "#e6e9e7";

export function layout(m: Mail) {
  const p = m.paragraphs.map((h) => `<p style="margin:0 0 16px;font:17px/1.6 'Source Sans 3',Helvetica,Arial,sans-serif;color:${INK}">${h}</p>`).join("");
  const cta = m.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:${GREEN}">
         <a href="${m.cta.url}" style="display:inline-block;padding:15px 28px;font:700 16px/1 'Source Sans 3',Helvetica,Arial,sans-serif;color:#ffffff;text-decoration:none;letter-spacing:.2px">${esc(m.cta.label)} →</a>
       </td></tr></table>
       <p style="margin:-12px 0 24px;font:13px/1.5 Helvetica,Arial,sans-serif;color:${INK_2}">Le bouton ne s'ouvre pas ? Copiez ce lien : <span style="color:${GREEN};word-break:break-all">${esc(m.cta.url)}</span></p>`
    : "";
  const panel = m.panel ? `<div style="margin:0 0 24px;padding:18px 20px;background:#f4f8f5;border-left:4px solid ${GREEN}">${m.panel}</div>` : "";
  const note = m.footnote ? `<p style="margin:0;font:14px/1.5 Helvetica,Arial,sans-serif;color:${INK_2}">${m.footnote}</p>` : "";

  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${esc(m.title)}</title>
<style>@media (max-width:620px){.wrap{width:100%!important}.pad{padding:24px 20px!important}.h1{font-size:28px!important}}</style>
</head>
<body style="margin:0;padding:0;background:#f1f3f2">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(m.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f3f2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background:#ffffff">
  <tr><td style="font-size:0;line-height:0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="33%" style="height:6px;background:${GREEN}"></td><td width="34%" style="height:6px;background:#fcd116"></td><td width="33%" style="height:6px;background:#e8112d"></td></tr></table></td></tr>
  <tr><td class="pad" style="padding:22px 36px 0">
    <a href="${SITE_URL}" style="text-decoration:none"><span style="font:700 22px/1 Fraunces,Georgia,'Times New Roman',serif;color:${INK}">Béninois <span style="color:${GREEN}">du Monde</span></span></a>
    <span style="float:right;font:600 12px/22px Helvetica,Arial,sans-serif;letter-spacing:1.2px;text-transform:uppercase;color:${INK_2}">${esc(m.eyebrow)}</span>
  </td></tr>
  <tr><td style="padding:18px 0 0"><img src="${SITE_URL}/images/mail-entete.jpg" width="600" height="200" alt="" style="display:block;width:100%;height:auto"></td></tr>
  <tr><td class="pad" style="padding:30px 36px 8px">
    <h1 class="h1" style="margin:0 0 18px;font:700 32px/1.15 Fraunces,Georgia,'Times New Roman',serif;color:${INK};letter-spacing:-.3px">${esc(m.title)}</h1>
    ${p}${m.panelFirst ? panel + cta : cta + panel}${note}
  </td></tr>
  <tr><td class="pad" style="padding:24px 36px 28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="border-top:1px solid ${LINE};padding-top:18px">
      <p style="margin:0 0 6px;font:600 12px/1.4 Helvetica,Arial,sans-serif;letter-spacing:1.2px;text-transform:uppercase;color:${INK_2}">Partenaire officiel du HCBE</p>
      <p style="margin:0 0 10px;font:14px/1.5 Helvetica,Arial,sans-serif;color:${INK_2}">Béninois du Monde, le média et le réseau de la diaspora béninoise. Haut Conseil des Béninois de l'Extérieur.</p>
      <p style="margin:0;font:13px/1.6 Helvetica,Arial,sans-serif;color:${INK_2}">
        <a href="${SITE_URL}" style="color:${GREEN};text-decoration:none">beninois-du-monde</a> &nbsp;·&nbsp;
        <a href="${SITE_URL}/compte/alertes" style="color:${GREEN};text-decoration:none">Mes alertes</a> &nbsp;·&nbsp;
        <a href="${SITE_URL}/contact" style="color:${GREEN};text-decoration:none">Nous écrire</a> &nbsp;·&nbsp;
        <a href="${SITE_URL}/legal/confidentialite" style="color:${GREEN};text-decoration:none">Confidentialité</a>
      </p>
    </td></tr></table>
  </td></tr>
</table>
<p style="margin:16px 0 0;font:12px/1.5 Helvetica,Arial,sans-serif;color:#8a918d">Vous recevez ce message parce que cette adresse est utilisée sur Béninois du Monde (compte, lettre ou demande).</p>
</td></tr></table>
</body></html>`;
}

/** Échec d'envoi, avec le code de réponse du service : 400 ou 422 = message ou adresse refusés. */
export class EnvoiImpossible extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}
export const adresseRefusee = (e: unknown) => e instanceof EnvoiImpossible && (e.status === 400 || e.status === 422);

async function send(to: string, subject: string, text: string, html: string) {
  if (process.env.BREVO_API_KEY) {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender: parseFrom(FROM), to: [{ email: to }], subject, textContent: text, htmlContent: html }),
    });
    if (!res.ok) throw new EnvoiImpossible(`Envoi e-mail impossible (Brevo ${res.status}) : ${await res.text()}`, res.status);
    return;
  }
  if (process.env.RESEND_API_KEY) {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({ from: FROM, to, subject, text, html });
    if (error) throw new EnvoiImpossible(`Envoi e-mail impossible (Resend) : ${error.message}`, error.statusCode ?? undefined);
    return;
  }
  console.log(`\n[mail → ${to}] ${subject}\n${text}\n`);
}

const SIGN = "\n\n— Béninois du Monde, partenaire officiel du HCBE\n" + SITE_URL;

/* ---------- Messages ---------- */

export function sendMagicLink(to: string, url: string) {
  return send(
    to,
    "Votre porte d'entrée, valable 24 h",
    `Bonjour,\n\nVous avez demandé à vous connecter à Béninois du Monde. Ouvrez ce lien pour entrer (valable 24 h) :\n${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ne faites rien : personne ne peut entrer sans ce lien.${SIGN}`,
    layout({
      preheader: "Un clic et vous êtes connecté. Lien valable 24 heures.",
      eyebrow: "Connexion",
      title: "On vous ouvre la porte.",
      paragraphs: ["Vous avez demandé à vous connecter à Béninois du Monde. Pas de mot de passe à retenir : ce lien suffit."],
      cta: { label: "Me connecter", url },
      footnote: "Lien valable 24 heures et utilisable une seule fois. Si vous n'êtes pas à l'origine de cette demande, ne faites rien : personne ne peut entrer sans ce lien.",
    }),
  );
}

export function sendEmailConfirmation(to: string, displayName: string, url: string) {
  return send(
    to,
    "Bienvenue ! Une dernière étape",
    `Bienvenue sur Béninois du Monde.\n\nUn compte vient d'être créé avec cette adresse${displayName ? ` au nom de ${displayName}` : ""}. Si ce n'est pas vous, n'ouvrez pas le lien : rien ne sera activé.\n\nConfirmez votre adresse pour activer votre compte :\n${url}\n\nEnsuite : complétez votre profil, choisissez ce qui est visible, publiez vos annonces et suivez les mots-clés qui vous intéressent.${SIGN}`,
    layout({
      preheader: "Confirmez votre adresse et votre espace s'ouvre.",
      eyebrow: "Bienvenue",
      title: "Bonne arrivée parmi les vôtres.",
      paragraphs: [
        `Votre compte${displayName ? ` au nom de <strong>${esc(displayName)}</strong>` : ""} est créé. Il ne manque qu'une confirmation pour l'activer et rejoindre le réseau de la diaspora béninoise.`,
      ],
      cta: { label: "Activer mon compte", url },
      panel: `<p style="margin:0 0 8px;font:600 15px/1.4 Helvetica,Arial,sans-serif;color:${INK}">Ensuite, en trois minutes :</p>
        <p style="margin:0;font:15px/1.7 Helvetica,Arial,sans-serif;color:${INK}">1. Complétez votre profil et choisissez ce qui est visible.<br>2. Suivez les mots-clés qui vous concernent (ville, métier, passion).<br>3. Publiez votre première annonce, votre événement ou votre bonne adresse.</p>`,
      footnote: "Vous n'avez pas créé de compte ? N'ouvrez pas ce lien : quelqu'un a saisi votre adresse, et rien ne sera activé sans vous. Lien valable 24 heures.",
    }),
  );
}

export function sendInvitation(to: string, displayName: string, url: string) {
  const prenom = displayName.trim();
  return send(
    to,
    prenom ? `${prenom}, votre espace vous attend` : "Votre espace vous attend",
    `Bonjour${prenom ? ` ${prenom}` : ""},\n\nLe HCBE a ouvert votre espace sur Béninois du Monde, le média et le réseau de la diaspora béninoise. Activez-le ici :\n${url}\n\nVous pourrez ensuite compléter votre profil, choisir ce qui est visible, publier et suivre ce qui se passe près de chez vous.${SIGN}`,
    layout({
      preheader: "Le HCBE vous a réservé une place sur Béninois du Monde.",
      eyebrow: "Invitation",
      title: prenom ? `${prenom}, votre place est prête.` : "Votre place est prête.",
      paragraphs: [
        "Le <strong>Haut Conseil des Béninois de l'Extérieur</strong> vous a ouvert un espace sur Béninois du Monde : le média et le réseau de la diaspora béninoise, de Cotonou à Montréal, de Paris à Lagos.",
        "Un clic pour l'activer. Vous décidez ensuite de tout : ce qui est visible, ce que vous publiez, les sujets que vous suivez.",
      ],
      cta: { label: "Activer mon espace", url },
      panel: `<p style="margin:0;font:15px/1.7 Helvetica,Arial,sans-serif;color:${INK}"><strong>Ce qui vous attend :</strong> l'annuaire des Béninois près de chez vous, les offres d'emploi et les annonces de la communauté, l'agenda des événements, les bons plans partenaires et les alertes par mots-clés.</p>`,
      footnote: "Ce lien vous est personnel. Si vous ne souhaitez pas de compte, ignorez simplement ce message : rien ne sera créé sans vous.",
    }),
  );
}

/* Compte préparé un par un par l'équipe : la personne relit sa fiche avant de la publier. */
export function sendComptePrepare(to: string, displayName: string, url: string) {
  const nom = displayName.trim();
  return send(
    to,
    "Votre profil est prêt : il reste à le valider",
    `Bonjour${nom ? ` ${nom}` : ""},\n\nL'équipe du HCBE a préparé votre profil sur Béninois du Monde. Ouvrez ce lien pour le relire, le corriger si besoin et le valider (valable 24 h) :\n${url}\n\nRien n'est visible sur le site tant que vous ne l'avez pas validé.${SIGN}`,
    layout({
      preheader: "Relisez votre fiche, corrigez-la si besoin, puis validez-la.",
      eyebrow: "Votre profil",
      title: nom ? `${esc(nom)}, votre profil est prêt.` : "Votre profil est prêt.",
      paragraphs: [
        "L'équipe du <strong>Haut Conseil des Béninois de l'Extérieur</strong> a préparé votre profil sur Béninois du Monde.",
        "Ouvrez-le, corrigez ce qui doit l'être, puis validez-le. Rien n'est visible sur le site avant votre validation.",
      ],
      cta: { label: "Relire et valider mon profil", url },
      footnote: "Lien personnel, valable 24 heures et utilisable une seule fois. S'il a expiré, demandez un lien de connexion sur la page « Se connecter » avec cette même adresse. Si vous ne souhaitez pas de compte, ignorez ce message.",
    }),
  );
}

/* Formulaire de contact : le message part vers l'adresse de contact du HCBE
   (CONTACT_EMAIL, sinon EMAIL_FROM). L'expéditeur n'est jamais affiché sur le site. */
export function sendContactMessage(from: { name: string; email: string }, subject: string, message: string) {
  const to = process.env.CONTACT_EMAIL ?? parseFrom(FROM).email;
  return send(
    to,
    `[Contact] ${subject}`,
    `Nouveau message reçu via le formulaire de contact.\n\nDe : ${from.name} <${from.email}>\nSujet : ${subject}\n\n${message}${SIGN}`,
    layout({
      preheader: `${from.name} vous écrit : ${subject}`,
      eyebrow: "Formulaire de contact",
      title: subject,
      paragraphs: [`<strong>${esc(from.name)}</strong> &lt;${esc(from.email)}&gt; a écrit via le formulaire de contact du site.`],
      panel: `<p style="margin:0;font:16px/1.65 Helvetica,Arial,sans-serif;color:${INK};white-space:pre-line">${esc(message)}</p>`,
      footnote: "Répondez directement à cette adresse depuis votre messagerie.",
    }),
  );
}

/* Messagerie relais : le destinataire reçoit le message et un lien pour répondre
   sur le site. L'adresse de l'expéditeur n'est jamais transmise. */
export function sendRelayNotification(to: string, fromName: string, subject: string, body: string, link: string) {
  return send(
    to,
    `${fromName} vous a écrit : ${subject}`,
    `${fromName} vous a écrit via Béninois du Monde :\n\n${body}\n\nRépondre sur le site (votre adresse reste privée) : ${link}${SIGN}`,
    layout({
      preheader: `${fromName} : ${body.slice(0, 90)}`,
      eyebrow: "Message reçu",
      title: `${fromName} vous a écrit.`,
      paragraphs: [`Objet : <strong>${esc(subject)}</strong>`],
      panel: `<p style="margin:0;font:16px/1.65 Helvetica,Arial,sans-serif;color:${INK};white-space:pre-line">${esc(body)}</p>`,
      cta: { label: "Répondre sur le site", url: link },
      panelFirst: true,
      footnote: "Votre adresse e-mail n'est jamais communiquée : toute la conversation passe par le site.",
    }),
  );
}

/* Newsletter : confirmation d'abonnement (double opt-in). */
export function sendNewsletterConfirm(to: string, url: string) {
  return send(
    to,
    "Un clic pour confirmer votre abonnement",
    `Vous avez demandé à recevoir la lettre de Béninois du Monde. Confirmez votre adresse en ouvrant ce lien (valable 7 jours) :\n${url}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message : rien ne sera envoyé.${SIGN}`,
    layout({
      preheader: "Confirmez votre adresse et la prochaine lettre est pour vous.",
      eyebrow: "Newsletter",
      title: "Encore un clic et c'est réglé.",
      paragraphs: ["Vous avez demandé à recevoir la lettre de Béninois du Monde : l'essentiel de la diaspora, chaque mois, dans votre boîte."],
      cta: { label: "Confirmer mon abonnement", url },
      footnote: "Lien valable 7 jours. Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : rien ne sera envoyé.",
    }),
  );
}

/* Newsletter : un numéro composé dans l'admin, lien de désinscription obligatoire. */
export function sendNewsletter(
  to: string,
  issue: { subject: string; intro: string; items: { title: string; href: string; label: string; excerpt: string; place: string }[] },
  unsubscribeUrl: string,
) {
  const list = issue.items
    .map(
      (i) => `<tr><td style="padding:14px 0;border-bottom:1px solid ${LINE}">
        <span style="display:inline-block;margin-bottom:6px;padding:2px 8px;background:#fdf4cd;font:700 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.8px;text-transform:uppercase;color:${INK}">${esc(i.label)}</span>${i.place ? `<span style="margin-left:8px;font:13px/1.4 Helvetica,Arial,sans-serif;color:${INK_2}">${esc(i.place)}</span>` : ""}<br>
        <a href="${i.href}" style="font:700 19px/1.35 'Source Sans 3',Helvetica,Arial,sans-serif;color:${INK};text-decoration:none">${esc(i.title)}</a>
        ${i.excerpt ? `<p style="margin:6px 0 0;font:15px/1.5 Helvetica,Arial,sans-serif;color:${INK_2}">${esc(i.excerpt)}</p>` : ""}</td></tr>`,
    )
    .join("");
  const text = `${issue.intro ? issue.intro + "\n\n" : ""}${issue.items.map((i) => `• [${i.label}] ${i.title}\n  ${i.href}`).join("\n")}\n\nSe désinscrire : ${unsubscribeUrl}${SIGN}`;
  return send(
    to,
    issue.subject,
    text,
    layout({
      preheader: issue.items[0]?.title ?? issue.subject,
      eyebrow: "La lettre",
      title: issue.subject,
      paragraphs: issue.intro ? [esc(issue.intro).replace(/\n/g, "<br>")] : [],
      panel: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${list}</table>`,
      panelFirst: true,
      cta: { label: "Tout voir sur le site", url: SITE_URL },
      footnote: `Vous recevez cette lettre parce que vous y êtes abonné. <a href="${unsubscribeUrl}" style="color:${INK_2}">Se désinscrire en un clic</a>.`,
    }),
  );
}

/* Alertes par mots-clés : la sélection du jour, un e-mail par membre. */
export function sendAlertDigest(to: string, items: { title: string; href: string; label: string }[], manageLink: string) {
  const n = items.length;
  const vus = items.slice(0, 20);
  const reste = n - vus.length;
  const autres = reste > 0 ? `Et ${reste} autre${reste > 1 ? "s" : ""} nouveauté${reste > 1 ? "s" : ""} à découvrir sur le site.` : "";
  const list = vus
    .map(
      (i) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${LINE}">
        <span style="display:inline-block;margin-bottom:4px;padding:2px 8px;background:#fdf4cd;font:700 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.8px;text-transform:uppercase;color:${INK}">${esc(i.label)}</span><br>
        <a href="${i.href}" style="font:600 17px/1.4 'Source Sans 3',Helvetica,Arial,sans-serif;color:${INK};text-decoration:none">${esc(i.title)}</a></td></tr>`,
    )
    .join("");
  return send(
    to,
    n > 1 ? `${n} nouveautés qui vous concernent` : "Une nouveauté qui vous concerne",
    `Voici ce qui vient de paraître sur vos mots-clés :\n\n${vus.map((i) => `• [${i.label}] ${i.title}\n  ${i.href}`).join("\n")}${autres ? `\n\n${autres} ${SITE_URL}` : ""}\n\nGérer mes alertes : ${manageLink}${SIGN}`,
    layout({
      preheader: items[0] ? `${items[0].label} : ${items[0].title}` : "Vos mots-clés ont parlé.",
      eyebrow: "Vos alertes",
      title: n > 1 ? `${n} nouveautés sur vos mots-clés.` : "Une nouveauté sur vos mots-clés.",
      paragraphs: ["Vous suivez ces sujets, voici ce qui vient de paraître. Un clic pour lire, postuler ou réserver."],
      panel: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${list}</table>${autres ? `<p style="margin:14px 0 0;font:15px/1.5 Helvetica,Arial,sans-serif;color:${INK_2}">${autres}</p>` : ""}`,
      cta: { label: "Gérer mes alertes", url: manageLink },
      panelFirst: true,
      footnote: "Vous recevez cet e-mail parce que vous avez créé une alerte. Modifiez vos mots-clés ou supprimez l'alerte à tout moment depuis votre espace.",
    }),
  );
}

/* Candidature : accusé de réception au candidat. */
/* Candidature à une offre publiée par l'équipe : le recruteur n'a pas de compte sur le site,
   il répond directement au candidat (qui en est prévenu avant d'envoyer). */
export function sendExternalApplication(to: string | null, c: { titre: string; nom: string; email: string; message: string; cv: string | null; href: string }) {
  return send(
    to || (process.env.CONTACT_EMAIL ?? parseFrom(FROM).email),
    `Candidature : ${c.titre}`,
    `${c.nom} répond à l'offre « ${c.titre} » publiée sur Béninois du Monde.\n${c.href}\n\n${c.message}\n${c.cv ? `\nCV : ${c.cv}\n` : ""}\nPour répondre au candidat : ${c.email}${SIGN}`,
    layout({
      preheader: `${c.nom} répond à votre offre.`,
      eyebrow: "Candidature",
      title: `${c.nom} postule à votre offre.`,
      paragraphs: [`Offre : <a href="${c.href}" style="color:${GREEN}">${esc(c.titre)}</a>`, `Pour répondre : <strong>${esc(c.email)}</strong>`],
      panel: `<p style="margin:0;font:16px/1.65 Helvetica,Arial,sans-serif;color:${INK};white-space:pre-line">${esc(c.message)}</p>`,
      panelFirst: true,
      ...(c.cv && { cta: { label: "Ouvrir le CV", url: c.cv } }),
      footnote: "Répondez au candidat à l'adresse ci-dessus. Cet e-mail est envoyé automatiquement par Béninois du Monde.",
    }),
  );
}

export function sendApplicationReceipt(to: string, offer: { title: string; url: string; recruiter: string }) {
  return send(
    to,
    `Candidature envoyée : ${offer.title}`,
    `Votre candidature à « ${offer.title} » (${offer.recruiter}) a bien été transmise via Béninois du Monde.\n\nLe recruteur vous répondra par la messagerie du site : ${SITE_URL}/compte/messages\n\nSuivre mes candidatures : ${SITE_URL}/compte/candidatures\nL'offre : ${offer.url}${SIGN}`,
    layout({
      preheader: `Votre candidature à ${offer.title} est partie.`,
      eyebrow: "Candidature",
      title: "C'est envoyé, bonne chance.",
      paragraphs: [`Votre candidature à <strong>${esc(offer.title)}</strong> a été transmise à ${esc(offer.recruiter)}. La réponse arrivera dans votre messagerie sur le site : votre e-mail n'a pas été communiqué.`],
      cta: { label: "Suivre mes candidatures", url: `${SITE_URL}/compte/candidatures` },
      panel: `<p style="margin:0;font:15px/1.6 Helvetica,Arial,sans-serif;color:${INK}"><strong>En attendant :</strong> vérifiez que votre <a href="${SITE_URL}/compte/cv" style="color:${GREEN}">CV</a> est à jour et créez une <a href="${SITE_URL}/compte/alertes" style="color:${GREEN}">alerte</a> sur votre métier pour ne rater aucune offre.</p>`,
      footnote: `Revoir l'offre : <a href="${offer.url}" style="color:${INK_2}">${esc(offer.title)}</a>.`,
    }),
  );
}

/* Rappel unique : profil sans ville ni bio une semaine après l'inscription. */
export function sendProfileReminder(to: string, displayName: string, url: string, manque: { ville: boolean; presentation: boolean }) {
  const prenom = displayName.trim();
  const constat = manque.ville && manque.presentation
    ? "il manque votre ville et votre présentation : difficile de vous trouver dans l'annuaire"
    : manque.ville
      ? "il manque votre ville : les Béninois près de chez vous ne peuvent pas vous trouver"
      : "il manque votre présentation : les visiteurs ne savent pas encore ce que vous faites";
  return send(
    to,
    "Complétez votre profil en deux minutes",
    `Bonjour${prenom ? ` ${prenom}` : ""},\n\nVotre compte Béninois du Monde est ouvert, mais ${constat}. Deux minutes suffisent :\n${url}${SIGN}`,
    layout({
      preheader: "Deux minutes pour être trouvé par la communauté.",
      eyebrow: "Votre profil",
      title: prenom ? `${prenom}, votre profil est presque prêt.` : "Votre profil est presque prêt.",
      paragraphs: [
        `Votre compte est ouvert, mais ${constat}.`,
        `Deux minutes suffisent : ${[manque.ville && "votre ville", manque.presentation && "une phrase sur vous", "trois mots-clés"].filter(Boolean).join(", ")}.`,
      ],
      cta: { label: "Compléter mon profil", url },
      footnote: "Vous recevez ce rappel une seule fois. Votre e-mail n'est jamais affiché sur le site.",
    }),
  );
}

/* Hebdo du lundi : les nouveautés du pays du membre (abonnés à la lettre seulement). */
export function sendWeeklyDigest(to: string, country: string, items: { title: string; href: string; label: string; place: string }[], unsubscribeUrl: string) {
  const list = items
    .map(
      (i) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${LINE}">
        <span style="display:inline-block;margin-bottom:4px;padding:2px 8px;background:#fdf4cd;font:700 11px/1.4 Helvetica,Arial,sans-serif;letter-spacing:.8px;text-transform:uppercase;color:${INK}">${esc(i.label)}</span>${i.place ? `<span style="margin-left:8px;font:13px/1.4 Helvetica,Arial,sans-serif;color:${INK_2}">${esc(i.place)}</span>` : ""}<br>
        <a href="${i.href}" style="font:600 17px/1.4 'Source Sans 3',Helvetica,Arial,sans-serif;color:${INK};text-decoration:none">${esc(i.title)}</a></td></tr>`,
    )
    .join("");
  const n = items.length;
  return send(
    to,
    `Cette semaine ${enPays(country)} : ${n} nouveauté${n > 1 ? "s" : ""}`,
    `Ce qui s'est passé cette semaine près de chez vous (${country}) :\n\n${items.map((i) => `• [${i.label}] ${i.title}\n  ${i.href}`).join("\n")}\n\nSe désinscrire : ${unsubscribeUrl}${SIGN}`,
    layout({
      preheader: items[0] ? `${items[0].label} : ${items[0].title}` : "Les nouveautés près de chez vous.",
      eyebrow: "Près de chez vous",
      title: `Cette semaine ${enPays(country)}.`,
      paragraphs: [`${n} nouveauté${n > 1 ? "s" : ""} publiée${n > 1 ? "s" : ""} par la communauté dans votre pays ces sept derniers jours.`],
      panel: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${list}</table>`,
      panelFirst: true,
      cta: { label: "Voir la page de mon pays", url: `${SITE_URL}/pays/${slugify(country)}` },
      footnote: `Vous recevez cet e-mail parce que vous êtes abonné à la lettre et que votre profil indique ${esc(country)}. <a href="${unsubscribeUrl}" style="color:${INK_2}">Se désinscrire</a>.`,
    }),
  );
}

/* Modération : la publication d'un membre a été supprimée du site par l'équipe. */
export function sendPublicationRemoved(to: string, r: { title: string; reason: string | null; displayName: string }) {
  const prenom = r.displayName.trim().split(" ")[0] ?? "";
  return send(
    to,
    `Votre publication a été supprimée : ${r.title}`,
    `Bonjour${prenom ? ` ${prenom}` : ""},\n\nL'équipe a supprimé « ${r.title} » du site, car elle ne respecte pas les règles de publication.${r.reason ? `\n\nMotif : ${r.reason}` : ""}\n\nVous pouvez la corriger depuis Mes publications : ${SITE_URL}/compte/publications\nL'équipe la relira avant de la remettre en ligne.\n\nLes règles : ${SITE_URL}/legal/cgu${SIGN}`,
    layout({
      preheader: `« ${r.title} » n'est plus en ligne.`,
      eyebrow: "Modération",
      title: "Publication supprimée.",
      paragraphs: [`L'équipe a supprimé <strong>${esc(r.title)}</strong> du site, car elle ne respecte pas les <a href="${SITE_URL}/legal/cgu" style="color:${GREEN}">règles de publication</a>. Vous pouvez la corriger : l'équipe la relira avant de la remettre en ligne.`],
      ...(r.reason && {
        panel: `<p style="margin:0 0 6px;font:600 13px/1.4 Helvetica,Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;color:${INK_2}">Motif</p><p style="margin:0;font:16px/1.6 Helvetica,Arial,sans-serif;color:${INK};white-space:pre-line">${esc(r.reason)}</p>`,
        panelFirst: true,
      }),
      cta: { label: "Corriger ma publication", url: `${SITE_URL}/compte/publications` },
      footnote: "Vous pensez que c'est une erreur ? Écrivez-nous par le formulaire de contact du site.",
    }),
  );
}

/* Modération : l'auteur est prévenu de la publication ou du refus (avec le motif). */
export function sendModerationResult(to: string, r: { title: string; published: boolean; href: string; reason: string | null; displayName: string }) {
  const prenom = r.displayName.trim().split(" ")[0] ?? "";
  if (r.published) {
    return send(
      to,
      `En ligne : ${r.title}`,
      `Bonne nouvelle${prenom ? ` ${prenom}` : ""} : « ${r.title} » est publié sur Béninois du Monde.\n${r.href}\n\nPartagez-le autour de vous : chaque lecture compte.${SIGN}`,
      layout({
        preheader: `« ${r.title} » est en ligne.`,
        eyebrow: "Publication",
        title: "C'est en ligne.",
        paragraphs: [`<strong>${esc(r.title)}</strong> a été relu par l'équipe et vient d'être publié. Merci de faire vivre la communauté.`],
        cta: { label: "Voir ma publication", url: r.href },
        panel: `<p style="margin:0;font:15px/1.6 Helvetica,Arial,sans-serif;color:${INK}"><strong>Faites-le savoir :</strong> partagez le lien sur WhatsApp ou vos réseaux. Vous pouvez modifier ou retirer la publication à tout moment depuis <a href="${SITE_URL}/compte/publications" style="color:${GREEN}">Mes publications</a>.</p>`,
      }),
    );
  }
  return send(
    to,
    `Votre publication n'a pas été retenue : ${r.title}`,
    `Bonjour${prenom ? ` ${prenom}` : ""},\n\n« ${r.title} » n'a pas été publié en l'état.${r.reason ? `\n\nMotif de l'équipe : ${r.reason}` : ""}\n\nVous pouvez corriger et soumettre de nouveau depuis Mes publications : ${SITE_URL}/compte/publications${SIGN}`,
    layout({
      preheader: `« ${r.title} » n'a pas été publié en l'état.`,
      eyebrow: "Modération",
      title: "Pas publié en l'état.",
      paragraphs: [`<strong>${esc(r.title)}</strong> n'a pas été retenu par l'équipe de modération. Rien de définitif : corrigez et soumettez de nouveau.`],
      panel: r.reason
        ? `<p style="margin:0 0 6px;font:600 13px/1.4 Helvetica,Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;color:${INK_2}">Motif de l'équipe</p><p style="margin:0;font:16px/1.6 Helvetica,Arial,sans-serif;color:${INK};white-space:pre-line">${esc(r.reason)}</p>`
        : `<p style="margin:0;font:15px/1.6 Helvetica,Arial,sans-serif;color:${INK}">Les motifs les plus fréquents : lieu manquant, texte trop court, coordonnées dans le texte (elles passent par la messagerie du site), contenu hors sujet.</p>`,
      panelFirst: true,
      cta: { label: "Corriger ma publication", url: `${SITE_URL}/compte/publications` },
      footnote: "Une question ? Répondez via le formulaire de contact du site.",
    }),
  );
}

/* Experts et hébergement : la décision de l'équipe est annoncée au membre, avec le motif. */
export function sendPropositionResult(to: string, p: { displayName: string; quoi: "expert" | "accueil"; decision: "validee" | "refusee" | "retiree"; reason: string | null; href: string }) {
  const prenom = p.displayName.trim().split(" ")[0] ?? "";
  const objet = p.quoi === "expert" ? "proposition d'expert" : "offre d'hébergement";
  const url = p.decision === "validee" ? p.href : `${SITE_URL}/compte/${p.quoi === "expert" ? "competences" : "accueil"}`;
  const titre = { validee: `Votre ${objet} est en ligne`, refusee: `Votre ${objet} n'a pas été retenue`, retiree: `Votre ${objet} a été retirée du site` }[p.decision];
  const phrase = p.decision === "validee"
    ? "Les membres peuvent maintenant vous écrire par la messagerie du site. Votre e-mail n'est jamais affiché."
    : "Vous pouvez la compléter et la proposer de nouveau depuis votre espace.";
  return send(
    to,
    titre,
    `Bonjour${prenom ? ` ${prenom}` : ""},\n\n${titre}.${p.reason ? `\n\nMessage de l'équipe : ${p.reason}` : ""}\n\n${phrase}\n${url}${SIGN}`,
    layout({
      preheader: `${titre}.`,
      eyebrow: p.quoi === "expert" ? "Experts" : "Hébergement",
      title: `${titre}.`,
      paragraphs: [phrase],
      ...(p.reason && {
        panel: `<p style="margin:0 0 6px;font:600 13px/1.4 Helvetica,Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;color:${INK_2}">Message de l'équipe</p><p style="margin:0;font:16px/1.6 Helvetica,Arial,sans-serif;color:${INK};white-space:pre-line">${esc(p.reason)}</p>`,
        panelFirst: true,
      }),
      cta: { label: p.decision === "validee" ? "Voir la page" : "Ouvrir mon espace", url },
    }),
  );
}

/* Compétences : un porteur de projet cherche un expert → e-mail au HCBE. */
export function sendExpertRequest(d: { nom: string; organisation: string; email: string; domaine: string; besoin: string }) {
  const to = process.env.CONTACT_EMAIL ?? parseFrom(FROM).email;
  return send(
    to,
    `[Compétences] ${d.organisation} cherche un expert : ${d.domaine}`,
    `Demande reçue via « Je cherche un expert ».\n\nDe : ${d.nom} (${d.organisation}) <${d.email}>\nDomaine : ${d.domaine}\n\n${d.besoin}\n\nExperts validés : ${SITE_URL}/admin/competences${SIGN}`,
    layout({
      preheader: `${d.organisation} cherche un expert en ${d.domaine}.`,
      eyebrow: "Compétences de la diaspora",
      title: `${d.organisation} cherche un expert.`,
      paragraphs: [`<strong>${esc(d.nom)}</strong> &lt;${esc(d.email)}&gt; · domaine : <strong>${esc(d.domaine)}</strong>`],
      panel: `<p style="margin:0;font:16px/1.65 Helvetica,Arial,sans-serif;color:${INK};white-space:pre-line">${esc(d.besoin)}</p>`,
      panelFirst: true,
      cta: { label: "Voir les experts validés", url: `${SITE_URL}/admin/competences` },
      footnote: "Répondez directement à cette adresse depuis votre messagerie.",
    }),
  );
}

/* Fiche entreprise / association / artiste validée par l'équipe. */
export function sendProVerified(to: string, r: { displayName: string; href: string }) {
  return send(
    to,
    `Votre fiche est dans l'annuaire : ${r.displayName}`,
    `Bonne nouvelle : la fiche « ${r.displayName} » a été validée par l'équipe et apparaît maintenant dans l'annuaire.\n${r.href}${SIGN}`,
    layout({
      preheader: `${r.displayName} est maintenant dans l'annuaire.`,
      eyebrow: "Annuaire",
      title: "Vous êtes dans l'annuaire.",
      paragraphs: [`La fiche <strong>${esc(r.displayName)}</strong> a été relue et validée par l'équipe. Elle apparaît maintenant dans l'annuaire, sur la carte et dans les pages pays.`],
      cta: { label: "Voir ma fiche", url: r.href },
      footnote: "Complétez-la quand vous voulez depuis Mon profil public.",
    }),
  );
}

/* Invitation envoyée par un membre à un proche. */
export function sendFriendInvite(to: string, r: { from: string; message: string; url: string; profileUrl: string }) {
  return send(
    to,
    `${r.from} vous invite sur Béninois du Monde`,
    `${r.from} vous invite à rejoindre Béninois du Monde, le réseau de la diaspora béninoise.${r.message ? `\n\n« ${r.message} »` : ""}\n\nInscription gratuite : ${r.url}${SIGN}`,
    layout({
      preheader: `${r.from} vous a réservé une place dans le réseau de la diaspora.`,
      eyebrow: "Invitation",
      title: `${r.from} vous invite.`,
      paragraphs: [`<strong>${esc(r.from)}</strong> est membre de Béninois du Monde, le média et le réseau des Béninois où qu'ils vivent : annuaire, emploi, événements, bonnes adresses, bons plans. Et vous invite à le rejoindre.`],
      panel: r.message ? `<p style="margin:0;font:italic 16px/1.6 Georgia,serif;color:${INK}">« ${esc(r.message)} »</p><p style="margin:8px 0 0;font:13px/1.4 Helvetica,Arial,sans-serif;color:${INK_2}">— <a href="${r.profileUrl}" style="color:${GREEN}">${esc(r.from)}</a></p>` : undefined,
      panelFirst: true,
      cta: { label: "Créer mon compte gratuit", url: r.url },
      footnote: "Vous recevez cet e-mail parce qu'un membre a saisi votre adresse pour vous inviter. Elle n'est pas conservée si vous ne vous inscrivez pas.",
    }),
  );
}

/* Tableau de bord mensuel pour le HCBE. */
export function sendMonthlyReport(to: string, mois: string, s: { inscrits: number; actifs: number; pays: number; publications: number; messages: number; candidatures: number; abonnes: number; experts: number }, regie: { advertiser: string; title: string; impressions: number; clicks: number }[], adminUrl: string) {
  const f = (n: number) => n.toLocaleString("fr-FR");
  const lignes = [
    ["Nouveaux comptes activés", s.inscrits], ["Membres actifs au total", s.actifs], ["Pays représentés", s.pays], ["Contenus publiés dans le mois", s.publications],
    ["Messages échangés", s.messages], ["Candidatures envoyées", s.candidatures], ["Abonnés à la lettre", s.abonnes], ["Experts validés", s.experts],
  ] as const;
  const table = lignes.map(([l, n]) => `<tr><td style="padding:7px 0;border-bottom:1px solid ${LINE};font:15px/1.4 Helvetica,Arial,sans-serif;color:${INK}">${l}</td><td align="right" style="padding:7px 0;border-bottom:1px solid ${LINE};font:700 15px/1.4 Helvetica,Arial,sans-serif;color:${INK}">${f(n)}</td></tr>`).join("");
  const pub = regie.length
    ? `<p style="margin:16px 0 6px;font:600 12px/1.4 Helvetica,Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;color:${INK_2}">Régie publicitaire</p>` +
      regie.map((r) => `<p style="margin:0 0 4px;font:14px/1.5 Helvetica,Arial,sans-serif;color:${INK}">${esc(r.advertiser)} — ${esc(r.title)} : ${f(r.impressions)} affichages, ${f(r.clicks)} clics</p>`).join("")
    : "";
  return send(
    to,
    `Béninois du Monde : le mois de ${mois} en chiffres`,
    `Tableau de bord ${mois}\n\n${lignes.map(([l, n]) => `${l} : ${f(n)}`).join("\n")}\n\n${regie.map((r) => `${r.advertiser} — ${r.title} : ${r.impressions} affichages, ${r.clicks} clics`).join("\n")}\n\nBack-office : ${adminUrl}${SIGN}`,
    layout({
      preheader: `${f(s.inscrits)} nouveaux membres, ${f(s.publications)} publications, ${f(s.pays)} pays.`,
      eyebrow: "Tableau de bord",
      title: `Le mois de ${mois}.`,
      paragraphs: ["Les chiffres du site pour le HCBE, calculés automatiquement. Les mêmes chiffres, en détail, sont dans le back-office."],
      panel: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${table}</table>${pub}`,
      panelFirst: true,
      cta: { label: "Ouvrir le back-office", url: adminUrl },
      footnote: "Envoyé le 1er de chaque mois à l'adresse de contact du site.",
    }),
  );
}

/* Rappel la veille d'un événement auquel le membre a dit « J'y vais ». */
export function sendEventReminder(to: string, e: { title: string; href: string; startsAt: Date; timezone: string; place: string; prenom: string }) {
  const quand = fmtEventDate(e.startsAt, e.timezone);
  const cotonou = fmtCotonou(e.startsAt, e.timezone);
  return send(
    to,
    `Demain : ${e.title}`,
    `${e.prenom ? `${e.prenom}, c` : "C"}'est demain : ${e.title}\n${quand}${cotonou ? ` · ${cotonou}` : ""}\n${e.place}\n\n${e.href}${SIGN}`,
    layout({
      preheader: `${quand} · ${e.place}`,
      eyebrow: "Rappel",
      title: `${e.prenom ? `${e.prenom}, c` : "C"}'est demain.`,
      paragraphs: [`Vous avez annoncé votre présence à <strong>${esc(e.title)}</strong>.`],
      panel: `<p style="margin:0 0 6px;font:700 17px/1.4 Helvetica,Arial,sans-serif;color:${INK}">${esc(quand)}${cotonou ? ` <span style="font-weight:400;color:${INK_2}">· ${esc(cotonou)}</span>` : ""}</p><p style="margin:0;font:15px/1.5 Helvetica,Arial,sans-serif;color:${INK_2}">${esc(e.place)}</p>`,
      panelFirst: true,
      cta: { label: "Voir l'événement", url: e.href },
      footnote: "Empêchement ? Ouvrez l'événement et cliquez de nouveau sur « J'y vais » pour vous désinscrire.",
    }),
  );
}

/* Entraide : un besoin d'aide publié dans la ville d'un membre volontaire. */
export function sendHelpAlert(to: string, h: { prenom: string; title: string; excerpt: string | null; category: string; urgent: boolean; lieu: string; href: string; auteur: string }) {
  const objet = `${h.urgent ? "Urgent · " : ""}Entraide à ${h.lieu || "proximité"} : ${h.title}`;
  return send(
    to,
    objet,
    `${h.prenom}, un membre a besoin d'aide près de chez vous.\n\n${h.urgent ? "URGENT — " : ""}${h.category} · ${h.lieu}\n${h.title}\n${h.excerpt ?? ""}\n\nRépondre (formulaire relais, votre e-mail reste caché) : ${h.href}\n\nVous recevez ce message parce que vous êtes volontaire pour l'entraide dans votre ville (Mon espace → Mes alertes).${SIGN}`,
    layout({
      preheader: `${h.category} · ${h.lieu}`,
      eyebrow: h.urgent ? "Entraide · urgent" : "Entraide",
      title: `${h.prenom}, quelqu'un a besoin d'aide près de chez vous.`,
      paragraphs: [`<strong>${esc(h.auteur)}</strong> vient de publier une demande d'entraide à <strong>${esc(h.lieu || "proximité")}</strong>. Si vous pouvez aider, répondez par le formulaire du site : votre e-mail reste caché.`],
      panel: `<p style="margin:0 0 6px;font:600 12px/1.4 Helvetica,Arial,sans-serif;letter-spacing:1px;text-transform:uppercase;color:${h.urgent ? "#e8112d" : INK_2}">${h.urgent ? "Urgent · " : ""}${esc(h.category)}</p><p style="margin:0 0 6px;font:700 18px/1.4 Helvetica,Arial,sans-serif;color:${INK}">${esc(h.title)}</p>${h.excerpt ? `<p style="margin:0;font:15px/1.5 Helvetica,Arial,sans-serif;color:${INK_2}">${esc(h.excerpt)}</p>` : ""}`,
      panelFirst: true,
      cta: { label: "Voir la demande et répondre", url: h.href },
      footnote: `Vous recevez ce message parce que vous êtes volontaire pour l'entraide dans votre ville. Pour ne plus l'être : <a href="${SITE_URL}/compte/alertes" style="color:${GREEN}">Mes alertes</a>.`,
    }),
  );
}

/* Recommandation publiée : le membre recommandé est prévenu. */
export function sendRecommendationNotice(to: string, r: { prenom: string; auteur: string; text: string; href: string }) {
  return send(
    to,
    `${r.auteur} vous recommande sur Béninois du Monde`,
    `${r.prenom}, ${r.auteur} vous a recommandé·e :\n\n« ${r.text} »\n\nLa recommandation est visible sur votre fiche : ${r.href}${SIGN}`,
    layout({
      preheader: `« ${r.text.slice(0, 90)}${r.text.length > 90 ? "…" : ""} »`,
      eyebrow: "Recommandation",
      title: `${r.prenom}, ${r.auteur} vous recommande.`,
      paragraphs: [`Un membre de la communauté a laissé une recommandation sur votre fiche. Elle est visible par tous les visiteurs de l'annuaire.`],
      panel: `<p style="margin:0;font:italic 17px/1.6 Georgia,'Times New Roman',serif;color:${INK}">« ${esc(r.text)} »</p><p style="margin:8px 0 0;font:600 13px/1.4 Helvetica,Arial,sans-serif;color:${INK_2}">— ${esc(r.auteur)}</p>`,
      panelFirst: true,
      cta: { label: "Voir ma fiche", url: r.href },
      footnote: "Cette recommandation vous semble déplacée ? Écrivez-nous par la page Contact : l'équipe la retirera.",
    }),
  );
}

/* ---------- Adhésion HCBE ---------- */

export function sendMembershipConfirmed(to: string, r: { prenom: string; plan: string; montant: string; echeance: string; manuelle: boolean; href: string }) {
  const intro = r.manuelle
    ? `Le HCBE a enregistré votre adhésion${r.montant ? ` (${r.montant})` : ""}. Elle est valable jusqu'au ${r.echeance}.`
    : `Votre paiement de ${r.montant} a bien été reçu. Votre adhésion est valable jusqu'au ${r.echeance}.`;
  return send(
    to,
    `Bienvenue parmi les adhérents du HCBE`,
    `Bonjour ${r.prenom},\n\n${intro}\n\nVotre profil porte maintenant le badge « Membre HCBE » et vous accédez aux avantages réservés aux adhérents. Merci de soutenir le Haut Conseil des Béninois de l'Extérieur.\n\nMon adhésion : ${r.href}${SIGN}`,
    layout({
      preheader: `Adhésion ${r.plan.toLowerCase()} valable jusqu'au ${r.echeance}.`,
      eyebrow: "Adhésion",
      title: `Merci ${esc(r.prenom)}, vous êtes adhérent·e.`,
      paragraphs: [
        esc(intro),
        `Votre profil porte maintenant le badge <strong>Membre HCBE</strong> et vous accédez aux avantages réservés aux adhérents. Merci de soutenir le Haut Conseil des Béninois de l'Extérieur.`,
      ],
      cta: { label: "Voir mon adhésion", url: r.href },
      panel: `<p style="margin:0;font:15px/1.5 Helvetica,Arial,sans-serif;color:${INK}"><strong>${esc(r.plan)}</strong>${r.montant ? ` · ${esc(r.montant)}` : ""}<br>Valable jusqu'au ${esc(r.echeance)}. Aucun prélèvement automatique : nous vous écrirons 30 jours avant l'échéance.</p>`,
      footnote: "Ce message vaut reçu. Pour une attestation, écrivez au HCBE depuis la page Contact.",
    }),
  );
}

export function sendMembershipReminder(to: string, r: { prenom: string; echeance: string; montant: string; href: string }) {
  return send(
    to,
    `Votre adhésion HCBE arrive à échéance le ${r.echeance}`,
    `Bonjour ${r.prenom},\n\nVotre adhésion au HCBE se termine le ${r.echeance}. Rien n'est prélevé automatiquement : pour la renouveler (${r.montant}), rendez-vous sur Mon adhésion.\n${r.href}\n\nSans renouvellement, votre compte reste actif et gratuit ; seuls le badge et les avantages réservés aux adhérents s'arrêtent.${SIGN}`,
    layout({
      preheader: `Renouvellement possible jusqu'au ${r.echeance}, sans prélèvement automatique.`,
      eyebrow: "Adhésion",
      title: "Votre adhésion se termine dans 30 jours.",
      paragraphs: [
        `Bonjour ${esc(r.prenom)}, votre adhésion au HCBE se termine le <strong>${esc(r.echeance)}</strong>. Rien n'est prélevé automatiquement : la renouveler ne prend qu'une minute.`,
        `Sans renouvellement, votre compte reste actif et gratuit ; seuls le badge « Membre HCBE » et les avantages réservés aux adhérents s'arrêtent.`,
      ],
      cta: { label: `Renouveler (${r.montant})`, url: r.href },
      footnote: "Vous pouvez aussi renouveler plus tard : la nouvelle adhésion démarre à la fin de l'actuelle.",
    }),
  );
}
