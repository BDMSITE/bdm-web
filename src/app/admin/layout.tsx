import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { flag } from "@/lib/settings";
import { AdminSidebar } from "@/components/admin/sidebar";
import { AdminTopbar } from "@/components/admin/ui";
import { AdminMobileNav } from "@/components/admin/mobile-nav";
import { AdminOnglets } from "@/components/admin/onglets";
import { aFaire } from "@/lib/admin-a-faire";

export const metadata: Metadata = {
  title: { default: "Espace de gestion", template: "%s — Gestion BDM" },
};

/* Coque du back-office : menu en 7 espaces, recherche de tâche, onglets, zone de travail.
   L'accès est filtré en amont par proxy.ts (rôle rédaction / modération / admin).
   Les pastilles de la nav sont calculées ici depuis la base. */

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Administrateur",
  MODERATOR: "Modération",
  EDITOR: "Rédaction",
  REGIE: "Régie publicitaire",
  USER: "Membre",
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [session, attente, deuxFacteursObligatoire] = await Promise.all([auth(), aFaire(), flag("securite.2fa_equipe")]);

  /* 2FA obligatoire pour l'équipe : sans secret TOTP, direction la page Sécurité. */
  if (deuxFacteursObligatoire && session?.user?.id) {
    const u = await db.user.findUnique({ where: { id: session.user.id }, select: { twoFactorSecret: true } });
    if (!u?.twoFactorSecret) redirect("/compte/securite?obligatoire=1");
  }

  const badges = { valider: attente.total };

  const user = session?.user
    ? {
        name: session.user.name || session.user.email || "Compte",
        roleLabel: ROLE_LABEL[session.user.role ?? ""] ?? "Membre",
      }
    : undefined;
  const regieSeule = session?.user?.role === "REGIE";

  const only = regieSeule ? ["/admin/regie"] : undefined;

  return (
    <div className="bureau flex min-h-screen bg-paper-2">
      <AdminSidebar badges={badges} user={user} only={only} />
      <div className="min-w-0 flex-1">
        <AdminTopbar only={only} />
        <AdminOnglets only={only} />
        <main className="mx-auto max-w-[78rem] px-4 pb-28 pt-6 sm:px-8 lg:pb-16 lg:pt-8">{children}</main>
        <AdminMobileNav badges={badges} only={only} />
      </div>
    </div>
  );
}
