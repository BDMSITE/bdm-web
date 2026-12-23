import { metaPage } from "@/lib/seo";
import { SectionListPage, type SectionConfig, type SectionSearch } from "@/components/site/section-page";

export const metadata = metaPage("/bons-plans", "Bons plans & réductions", "Réductions et offres de partenaires pour les Béninois du monde.");

const CONFIG: SectionConfig = {
  section: "/bons-plans",
  carte: "bonsplans",
  pre: "Bons plans &",
  em: "réductions",
  desc: "Les réductions et les offres de nos partenaires pour la communauté.",
  types: [
    "DEAL"
  ],
  placeholder: "Partenaire, bon plan…",
  publishLabel: "Proposer un partenariat",
  publishHref: "/contact?sujet=Devenir%20annonceur%20%2F%20partenaire",
  empty: {
    title: "Aucun bon plan pour l'instant",
    text: "Les offres partenaires seront publiées ici dès les premiers accords signés."
  },
};

export default function Page({ searchParams }: { searchParams: SectionSearch }) {
  return <SectionListPage config={CONFIG} searchParams={searchParams} />;
}
