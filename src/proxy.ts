import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextProxy, type NextRequest } from "next/server";
import { authConfig, STAFF_ROLES, REGIE_ONLY } from "@/lib/auth.config";

/* Protection des routes (Next 16 : proxy = ex-middleware). Ne lit que le JWT de
   session, sans base de données : /compte/* exige d'être connecté, /admin/* exige un
   rôle d'équipe (Régie : seulement /admin/regie). Transmet aussi le chemin demandé au
   layout racine (en-tête x-pathname) pour le mode maintenance.
   Les règles sont appliquées ici explicitement : avec la forme auth(fn), le callback
   « authorized » n'est pas appliqué automatiquement. */

const garde = NextAuth(authConfig).auth((req) => {
  const { pathname } = req.nextUrl;
  const user = req.auth?.user;
  const connexion = () => NextResponse.redirect(new URL(`/connexion?callbackUrl=${encodeURIComponent(pathname + req.nextUrl.search)}`, req.nextUrl));

  if (pathname.startsWith("/admin")) {
    if (!user) return connexion();
    if (!STAFF_ROLES.has(user.role ?? "")) return NextResponse.redirect(new URL("/compte?acces=refuse", req.nextUrl));
    if (user.role === "REGIE" && !REGIE_ONLY.some((p) => pathname.startsWith(p))) return NextResponse.redirect(new URL("/admin/regie", req.nextUrl));
  }
  if (pathname.startsWith("/compte") && !user) return connexion();

  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}) as unknown as NextProxy;

/* Auth.js renouvelle le cookie de session à chaque réponse. Un préchargement parti juste
   avant « Se déconnecter » et revenu juste après remettait donc la session en place : on
   ne la renouvelle que sur un vrai chargement de page (qui demande du HTML), jamais en
   arrière-plan. « Sec-Fetch-Dest » ne convient pas : le service worker l'efface. */
export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  const res = await garde(req, event);
  if (res && !req.headers.get("accept")?.includes("text/html")) res.headers.delete("set-cookie");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/|pub/|icons/|maplibre/|pdfjs/|fichiers/|manifest.webmanifest|sw.js|robots.txt|sitemap.xml|flux.xml|api/).*)"],
};
