import Link from "next/link";
import { metaPage } from "@/lib/seo";
import { SiteHeader, SiteFooter, AdSlot, PageBanner } from "@/components/site/chrome";
import { auth } from "@/lib/auth";
import { PublierForm } from "./form";

export const metadata = metaPage("/publier", "Publier sur Béninois du Monde", "Publiez gratuitement un article, une offre, un événement, une adresse ou une annonce sur Béninois du Monde.");

/* Guichet « Publier » (CDC §7.1). Connecté : formulaire réel (contenu en ligne
   dès l'envoi). Non connecté : explication des étapes et bouton de connexion. */

const ETAPES = [
  { t: "Je me connecte", d: "Compte gratuit : membre, entreprise, association ou artiste." },
  { t: "Je remplis le formulaire", d: "Type de contenu, titre, texte, lieu et mots-clés." },
  { t: "Je publie", d: "Votre contenu est en ligne aussitôt, dans sa rubrique et dans la recherche." },
  { t: "Je garde la main", d: "Modifiez ou retirez votre publication quand vous voulez." },
];

export default async function PublierPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const [session, { type }] = await Promise.all([auth(), searchParams]);
  const typeInitial = typeof type === "string" && /^[A-Z_]+$/.test(type) ? type : undefined;
  const user = session?.user ?? null;

  return (
    <>
      <SiteHeader />

      <PageBanner
        pre="Publier sur"
        em="Béninois du Monde"
        desc="Membres, entreprises, associations et artistes publient directement leurs articles, offres, événements, adresses et annonces. C'est en ligne aussitôt."
      />

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div>
            {user ? (
              <PublierForm typeInitial={typeInitial} />
            ) : (
              <>
                <h2 className="section-title mb-5 text-2xl">
                  Comment ça <em>marche ?</em>
                </h2>
                <ol className="grid gap-4 sm:grid-cols-2">
                  {ETAPES.map((e, i) => (
                    <li key={e.t} className="bg-paper-2 p-6">
                      <span className="font-display text-3xl font-black text-line">{i + 1}</span>
                      <h3 className="mt-1 font-bold">{e.t}</h3>
                      <p className="mt-1 text-sm text-ink-2">{e.d}</p>
                    </li>
                  ))}
                </ol>
                <div className="mt-8 bg-primary-faint p-6 text-center">
                  <p className="font-display text-lg font-bold">Connectez-vous pour publier</p>
                  <p className="mx-auto mt-1 max-w-md text-sm text-ink-2">
                    La publication est réservée aux membres connectés. Pas encore de compte ? L&apos;inscription est gratuite.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-3">
                    <Link href={`/connexion?callbackUrl=${encodeURIComponent(typeInitial ? `/publier?type=${typeInitial}` : "/publier")}`} className="whitespace-nowrap rounded bg-primary px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                      Se connecter
                    </Link>
                    <Link href={`/inscription?callbackUrl=${encodeURIComponent(typeInitial ? `/publier?type=${typeInitial}` : "/publier")}`} className="whitespace-nowrap rounded border-2 border-primary px-5 py-2 text-sm font-bold text-primary hover:bg-primary hover:text-white">
                      Créer un compte
                    </Link>
                  </div>
                </div>
              </>
            )}
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6">
              <h3 className="section-title text-xl">
                Avant de <em>publier</em>
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-ink-2">
                <li>Un contenu = un lieu (pays, ville) et des mots-clés.</li>
                <li>Aucune coordonnée personnelle dans le texte : le contact passe par le formulaire relais du site.</li>
                <li>Les contenus publicitaires ou hors charte sont supprimés par l&apos;équipe.</li>
              </ul>
              <Link href="/legal/cgu" className="mt-3 inline-block text-sm font-bold text-primary hover:underline">
                Lire la charte de publication
              </Link>
            </div>
            <div className="bg-paper-2 p-6">
              <h3 className="section-title text-xl">
                Vous <em>recrutez ?</em>
              </h3>
              <p className="mt-2 text-sm text-ink-2">Offres d&apos;emploi et de stage : tout est expliqué dans l&apos;espace recruteur.</p>
              <Link href="/emploi/recruteurs" className="mt-3 inline-block whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                Espace recruteur
              </Link>
            </div>
            <AdSlot slot="SIDE" section="publier" />
          </aside>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
