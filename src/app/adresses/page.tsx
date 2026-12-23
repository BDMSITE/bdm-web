import { metaPage } from "@/lib/seo";
import { SectionListPage, type SectionConfig, type SectionSearch } from "@/components/site/section-page";

export const metadata = metaPage("/adresses", "Les bonnes adresses", "Restaurants, commerces et services béninois dans le monde, recommandés par la communauté.");

const CONFIG: SectionConfig = {
  section: "/adresses",
  carte: "adresses",
  pre: "Les bonnes",
  em: "adresses",
  desc: "Restaurants, commerces et services béninois dans le monde, proposés par la communauté.",
  types: [
    "PLACE"
  ],
  placeholder: "Nom, ville…",
  categoriesFrom: "PLACE",
  publishLabel: "Proposer une adresse",
  empty: {
    title: "Aucune adresse référencée",
    text: "Les bonnes adresses de la communauté apparaîtront ici."
  }
};

export default function Page({ searchParams }: { searchParams: SectionSearch }) {
  return <SectionListPage config={CONFIG} searchParams={searchParams} />;
}
