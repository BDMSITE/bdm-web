import { metaPage } from "@/lib/seo";
import { SectionListPage, type SectionConfig, type SectionSearch } from "@/components/site/section-page";

export const metadata = metaPage("/emploi", "Offres d'emploi & stages", "Offres d'emploi, de stage et de volontariat pour les Béninois du monde : au Bénin, en Afrique et dans la diaspora.");

const CONFIG: SectionConfig = {
  section: "/emploi",
  carte: "offres",
  pre: "Offres d'",
  em: "emploi & stages",
  desc: "Les offres publiées par les entreprises, associations et institutions pour les Béninois du monde : au Bénin, en Afrique et dans la diaspora.",
  types: [
    "JOB",
    "INTERNSHIP"
  ],
  placeholder: "Métier, entreprise, ville…",
  contractTypes: true,
  publishLabel: "Déposer une offre",
  empty: {
    title: "Aucune offre pour l'instant",
    text: "Les offres d'emploi et de stage apparaîtront ici dès qu'un recruteur en publiera une."
  },
};

export default function Page({ searchParams }: { searchParams: SectionSearch }) {
  return <SectionListPage config={CONFIG} searchParams={searchParams} />;
}
