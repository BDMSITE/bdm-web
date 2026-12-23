import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { flag } from "@/lib/settings";
import { STAFF_ROLES } from "@/lib/auth.config";

/* Contrôle d'accès au back-office, côté serveur. proxy.ts ne lit que le cookie : une
   personne retirée de l'équipe ou suspendue continuait de voir les pages. Ici, auth()
   relit le rôle et l'état du compte en base à chaque page et à chaque action. */

/** Membre de l'équipe connecté, ou null. La double authentification compte si elle est obligatoire. */
export async function membreEquipe(roles: ReadonlySet<string> = STAFF_ROLES) {
  const user = (await auth())?.user;
  if (!user?.id || !roles.has(user.role ?? "")) return null;
  if (!user.deuxFacteurs && (await flag("securite.2fa_equipe"))) return null;
  return user;
}

const HORS_REGIE = new Set([...STAFF_ROLES].filter((r) => r !== "REGIE"));
const REGIE = new Set(["REGIE", "ADMIN"]);

/** À appeler en tête de chaque page du back-office. Le rôle Régie n'ouvre que la régie. */
export async function exigerEquipe({ regie = false } = {}) {
  const user = (await auth())?.user;
  if (!user?.id) redirect("/connexion?callbackUrl=/admin");
  if (!STAFF_ROLES.has(user.role ?? "")) redirect("/compte?acces=refuse");
  if (!user.deuxFacteurs && (await flag("securite.2fa_equipe"))) redirect("/compte/securite?obligatoire=1");
  if (!(regie ? REGIE : HORS_REGIE).has(user.role ?? "")) redirect(user.role === "REGIE" ? "/admin/regie" : "/admin");
  return user;
}
