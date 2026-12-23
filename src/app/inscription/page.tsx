import Link from "next/link";
import { Check } from "lucide-react";
import { avecSuite, suiteSure } from "@/lib/suite";
import { metaPage } from "@/lib/seo";
import { SiteHeader, SiteFooter, PageBanner, LangSwitch } from "@/components/site/chrome";
import { InscriptionForm } from "./form";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata = metaPage("/inscription", "Créer un compte", "Créez votre compte gratuit et rejoignez le réseau des Béninois du monde.", { fr: "/inscription", en: "/en/join" });

/* Inscription gratuite, un seul type de compte : Membre (décision Josué 30/10).
   Ce que le membre représente (lui-même, une entreprise, une association, un
   artiste) se choisit ensuite dans le profil. Le compte est créé PENDING_EMAIL ;
   le lien reçu par e-mail l'active. */

export default async function InscriptionPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const suite = suiteSure((await searchParams).callbackUrl);
  return (
    <>
      <SiteHeader />
      <PageBanner
        pre="Créer un"
        em="compte gratuit"
        desc="Particuliers, entreprises, associations, artistes : un seul compte membre, gratuit. Vous publiez directement sur le site."
      >
        <LangSwitch fr={avecSuite("/inscription", suite)} en={avecSuite("/en/join", suite)} current="fr" />
      </PageBanner>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <InscriptionForm suite={suite} turnstileSiteKey={turnstileSiteKey} />

          <aside className="space-y-6">
            <div className="bg-primary-faint p-6">
              <h3 className="section-title text-xl">Gratuit, <em>vraiment</em></h3>
              <ul className="mt-3 space-y-2 text-sm">
                {["Profil dans l'annuaire mondial", "Publication directe de vos contenus", "Alertes e-mail sur vos mots-clés", "CV visible des recruteurs si vous voulez", "Messagerie du site, sans montrer votre e-mail"].map((b) => (
                  <li key={b} className="flex gap-2"><Check aria-hidden className="mt-0.5 h-4.5 w-4.5 shrink-0 text-primary" strokeWidth={3} />{b}</li>
                ))}
              </ul>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Vos données restent les vôtres : présence dans l&apos;annuaire au choix, export et suppression
              en libre-service. <Link href="/legal/confidentialite" className="font-bold text-primary hover:underline">Politique de confidentialité</Link>.
            </p>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
