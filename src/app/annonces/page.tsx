import { metaPage } from "@/lib/seo";
import { SectionListPage, type SectionConfig, type SectionSearch } from "@/components/site/section-page";

export const metadata = metaPage("/annonces", "Petites annonces", "Petites annonces entre Béninois du monde : logement, covoiturage, services, bonnes affaires. Dépôt gratuit.");

const CONFIG: SectionConfig = {
  section: "/annonces",
  carte: "annonces",
  pre: "Petites",
  em: "annonces",
  desc: "Entre membres : bonnes affaires, logement, covoiturage, services. Dépôt gratuit, réponse réservée aux inscrits.",
  types: [
    "CLASSIFIED"
  ],
  placeholder: "Objet, ville…",
  categoriesFrom: "CLASSIFIED",
  publishLabel: "Déposer une annonce",
  empty: {
    title: "Aucune annonce en ligne",
    text: "Les petites annonces des membres apparaîtront ici."
  }
};

export default function Page({ searchParams }: { searchParams: SectionSearch }) {
  return <SectionListPage config={CONFIG} searchParams={searchParams} />;
}
