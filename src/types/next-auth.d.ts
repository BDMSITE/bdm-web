import type { AccountType, Role } from "@prisma/client";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    role?: Role;
    accountType?: AccountType;
  }
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role?: Role;
      accountType?: AccountType;
      /** Double authentification activée. */
      deuxFacteurs?: boolean;
      /** Heure (ms) de la connexion par lien reçu par e-mail. */
      lienLe?: number;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: Role;
    accountType?: AccountType;
    deuxFacteurs?: boolean;
    lienLe?: number;
  }
}
