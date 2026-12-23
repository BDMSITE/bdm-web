import Link from "next/link";
import { profileHref } from "@/lib/routes";
import { estPublic, type ProfilLien } from "@/lib/profil-public";

/** Nom d'un membre : lien vers sa fiche si elle est en ligne, simple texte sinon. */
export function LienProfil({ p, className = "font-bold text-primary hover:underline" }: { p: ProfilLien; className?: string }) {
  return estPublic(p) ? <Link href={profileHref(p.slug)} className={className}>{p.displayName}</Link> : <span className="font-bold">{p.displayName}</span>;
}
