import Link from "next/link";
import { Check } from "lucide-react";
import { avecSuite, suiteSure } from "@/lib/suite";
import { PasswordInput } from "@/components/site/password-input";
import type { Metadata } from "next";
import { simples, type Param } from "@/lib/params";
import { SiteHeader, SiteFooter } from "@/components/site/chrome";
import { loginAction, magicLinkAction } from "@/lib/actions/auth";

export const metadata: Metadata = { title: "Connexion" };

const MESSAGES: Record<string, { tone: "ok" | "err"; text: string }> = {
  "erreur=identifiants": { tone: "err", text: "E-mail ou mot de passe incorrect." },
  "erreur=email_non_confirme": { tone: "err", text: "Confirmez d'abord votre adresse : ouvrez le lien reçu par e-mail, ou demandez-en un nouveau ci-dessous." },
  "erreur=email": { tone: "err", text: "Adresse e-mail invalide." },
  "erreur=2fa_expire": { tone: "err", text: "Délai dépassé pour le code de double authentification : reconnectez-vous." },
  "erreur=trop": { tone: "err", text: "Trop de tentatives : patientez un quart d'heure avant de réessayer." },
  "erreur=inconnu": { tone: "err", text: "Aucun compte avec cette adresse. Vérifiez l'orthographe ou créez votre compte gratuit." },
  "erreur=auth": { tone: "err", text: "Connexion impossible pour le moment. Réessayez dans quelques instants." },
  "erreur=envoi": { tone: "err", text: "L'e-mail n'a pas pu partir. Réessayez dans quelques instants." },
  "inscrit=sans_mail": { tone: "err", text: "Votre compte est créé, mais l'e-mail de confirmation n'a pas pu partir. Demandez un nouveau lien ci-dessous pour l'activer." },
  "envoye=1": { tone: "ok", text: "Lien envoyé ! Vérifiez votre boîte mail (dossier indésirables inclus)." },
  "inscrit=1": { tone: "ok", text: "Compte créé ! Un lien de confirmation vous a été envoyé : cliquez dessus pour activer votre compte." },
};

const INPUT = "w-full rounded border border-line bg-paper px-3 py-2.5 text-sm focus:border-primary focus:outline-none";

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, Param>>;
}) {
  const sp = simples(await searchParams);
  /* Auth.js colle « ?provider=…&type=… » derrière l'URL de retour déjà paramétrée (/connexion?envoye=1) :
     on ne garde que la valeur avant le second « ? ». */
  const key = Object.entries(sp).map(([k, v]) => `${k}=${(v ?? "").split("?")[0]}`).find((k) => k in MESSAGES);
  const message = key ? MESSAGES[key] : null;
  const suite = suiteSure(sp.callbackUrl);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid max-w-4xl gap-8 px-4 py-12 md:grid-cols-2">
        <section className="border border-line p-6">
          <div className="flex items-center justify-between gap-3">
            <h1 className="section-title text-2xl">Se <em>connecter</em></h1>
            <Link href={avecSuite("/en/sign-in", suite)} lang="en" className="text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">English</Link>
          </div>

          {message && (
            <p
              role={message.tone === "err" ? "alert" : "status"}
              className={`mt-4 rounded border px-3 py-2.5 text-sm ${
                message.tone === "err"
                  ? "border-danger bg-danger-light text-danger"
                  : "border-primary bg-primary-faint text-primary-dark"
              }`}
            >
              {message.text}
            </p>
          )}

          <form action={loginAction} className="mt-5 space-y-4">
            <input type="hidden" name="suite" value={suite} />
            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-bold">E-mail</label>
              <input id="email" name="email" type="email" required autoComplete="email" className={INPUT} />
            </div>
            <div>
              <label htmlFor="pass" className="mb-1 block text-sm font-bold">Mot de passe</label>
              <PasswordInput id="pass" name="password" required autoComplete="current-password" className={INPUT} />
            </div>
            <button type="submit" className="w-full rounded bg-primary py-3 text-base font-bold text-white hover:bg-primary-dark">
              Connexion
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-sm font-semibold text-muted">
            <span className="h-px flex-1 bg-line" /> ou <span className="h-px flex-1 bg-line" />
          </div>

          <form action={magicLinkAction} className="space-y-3">
            <input type="hidden" name="suite" value={suite} />
            <label htmlFor="email-magic" className="block text-sm font-bold">
              Sans mot de passe : recevoir un lien de connexion
            </label>
            <input id="email-magic" name="email" type="email" required autoComplete="email" placeholder="votre@email.com" className={INPUT} />
            <button type="submit" className="w-full rounded border-2 border-line py-3 text-base font-bold text-ink-2 hover:border-primary hover:text-primary">
              Recevoir un lien magique par e-mail
            </button>
            <p className="text-xs text-muted">Mot de passe oublié ? Ce lien vous connecte sans le saisir ; vous pourrez ensuite en choisir un nouveau dans « Sécurité ».</p>
          </form>
        </section>

        <section className="bg-primary-faint p-6">
          <h2 className="section-title text-2xl">Pas encore <em>membre ?</em></h2>
          <p className="mt-3 text-sm text-ink-2">L&apos;inscription est gratuite et ouverte à tous : particuliers, entreprises, associations, artistes.</p>
          <ul className="mt-4 space-y-2 text-sm">
            {["Profil dans l'annuaire mondial", "Publication directe : articles, offres, événements, annonces", "Alertes e-mail sur vos mots-clés", "CV visible des recruteurs si vous le souhaitez", "Bons plans et réductions partenaires"].map((b) => (
              <li key={b} className="flex gap-2"><Check aria-hidden className="mt-0.5 h-4.5 w-4.5 shrink-0 text-primary" strokeWidth={3} />{b}</li>
            ))}
          </ul>
          <Link href={avecSuite("/inscription", suite)} className="mt-5 inline-block rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
            Créer mon compte gratuit
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
