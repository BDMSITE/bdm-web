import NextAuth, { AuthError, CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Resend from "next-auth/providers/resend";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { verify } from "argon2";
import { z } from "zod";
import { db } from "./db";
import { cookies } from "next/headers";
import { sendMagicLink, sendInvitation, sendEmailConfirmation, sendComptePrepare } from "./mail";
import { PREPARE_PAR_EQUIPE } from "./compte-prepare";
import { authConfig } from "./auth.config";
import { signToken, verifyToken } from "./signed-token";
import { rateLimit } from "./ratelimit";
import { suiteSure } from "./suite";
import { cache } from "react";

/* Auth.js : e-mail + mot de passe (Argon2) et lien magique (Resend).
   Sessions JWT (obligatoire avec le fournisseur Credentials) ; l'adaptateur
   Prisma sert aux jetons de lien magique et aux futurs comptes OAuth.
   Le lien magique vaut aussi confirmation d'adresse : le compte passe ACTIVE. */

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

/* Une seule lecture par page, même si plusieurs composants appellent auth(). */
const etatCompte = cache((id: string) => db.user.findUnique({ where: { id }, select: { role: true, accountType: true, status: true, twoFactorSecret: true } }));

class EmailNonConfirme extends CredentialsSignin {
  code = "email_non_confirme";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(db),
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        /* Appelable sans passer par la page de connexion : mêmes garde-fous ici. */
        if (!(await rateLimit(`auth:${email}`, 10, 900))) return null;
        const user = await db.user.findUnique({ where: { email } });
        // Double authentification : seul loginAction, qui demande le code, ouvre ces comptes.
        if (!user?.passwordHash || user.twoFactorSecret) return null;
        if (!(await verify(user.passwordHash, parsed.data.password))) return null;
        if (user.status === "PENDING_EMAIL") throw new EmailNonConfirme();
        if (user.status !== "ACTIVE") return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
          role: user.role,
          accountType: user.accountType,
        };
      },
    }),
    Credentials({
      id: "two-factor",
      credentials: { token: {} },
      /* Deuxième étape : loginAction a déjà vérifié le mot de passe puis le code
         TOTP ; le jeton signé (5 min) prouve ces deux vérifications. */
      async authorize(raw) {
        const p = verifyToken<{ uid: string }>(typeof raw?.token === "string" ? raw.token : undefined, "2fa-ok");
        if (!p?.uid) return null;
        const user = await db.user.findUnique({ where: { id: p.uid } });
        if (!user || user.status !== "ACTIVE") return null;
        return { id: user.id, email: user.email, name: user.name, image: user.image, role: user.role, accountType: user.accountType };
      },
    }),
    Resend({
      from: process.env.EMAIL_FROM,
      // Compte importé jamais activé → e-mail d'invitation ; sinon lien de connexion
      async sendVerificationRequest({ identifier, url }) {
        const user = await db.user.findUnique({
          where: { email: identifier },
          select: { status: true, importedFrom: true, profile: { select: { displayName: true } } },
        });
        try {
          if (user?.status === "PENDING_EMAIL") {
            const nom = user.profile?.displayName ?? "";
            await (user.importedFrom === PREPARE_PAR_EQUIPE ? sendComptePrepare(identifier, nom, url) : user.importedFrom ? sendInvitation(identifier, nom, url) : sendEmailConfirmation(identifier, nom, url));
          } else await sendMagicLink(identifier, url);
        } catch (e) {
          // Une AuthError remonte jusqu'à l'action ; une autre erreur serait annoncée comme un envoi réussi.
          console.error("[auth] e-mail de connexion non parti", e);
          throw new AuthError("Envoi de l'e-mail impossible");
        }
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    /* Le jeton relit rôle et état du compte en base à chaque lecture côté serveur : une
       suspension ou un changement de rôle prend effet tout de suite. */
    async jwt({ token, user, account }) {
      if (user) {
        token.role = user.role;
        token.accountType = user.accountType;
        // Entrée par lien reçu par e-mail : permet de redéfinir un mot de passe oublié.
        if (account?.provider === "resend") token.lienLe = Date.now();
        return token;
      }
      if (!token.sub) return token;
      const u = await etatCompte(token.sub);
      if (!u || u.status === "SUSPENDED" || u.status === "DELETED") return null;
      token.role = u.role;
      token.accountType = u.accountType;
      token.deuxFacteurs = Boolean(u.twoFactorSecret);
      return token;
    },
    // Lien magique : un compte suspendu ou supprimé ne rentre pas
    async signIn({ user, account, email }) {
      if (account?.provider !== "resend" || !user.email) return true;
      const u = await db.user.findUnique({ where: { email: user.email }, select: { id: true, status: true, twoFactorSecret: true } });
      if (!u) return "/connexion?erreur=inconnu";
      if (u.status === "SUSPENDED" || u.status === "DELETED") return false;
      if (email?.verificationRequest) return (await rateLimit(`lien:${user.email}`, 6, 3600)) || "/connexion?erreur=trop";
      /* Double authentification : le lien remplace le mot de passe, pas le code. */
      if (u.twoFactorSecret) {
        const jar = await cookies();
        const retour = jar.get("__Secure-authjs.callback-url")?.value ?? jar.get("authjs.callback-url")?.value ?? "";
        const suite = suiteSure(URL.canParse(retour) ? new URL(retour).pathname + new URL(retour).search : retour);
        jar.set("bdm_2fa", signToken({ purpose: "2fa-pending", uid: u.id, suite }, 300), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 300 });
        return "/connexion/code";
      }
      return true;
    },
  },
  events: {
    async signIn({ user, account }) {
      if (account?.provider === "resend" && user.id) {
        await db.user.updateMany({
          where: { id: user.id, status: "PENDING_EMAIL" },
          data: { status: "ACTIVE", emailVerified: new Date() },
        });
        if (user.email) await db.subscriber.updateMany({ where: { email: user.email, confirmedAt: null }, data: { confirmedAt: new Date() } });
      }
    },
  },
});
