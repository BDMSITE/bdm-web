import { del } from "@vercel/blob";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { cvBlobPath, cvRoute } from "@/lib/cv";
import { effacer } from "@/lib/fichiers";
import { indexProfile } from "@/lib/search";

/* Suppression d'un compte, par le membre (compte.ts) ou par un administrateur (comptes.ts) :
   données personnelles et fichiers effacés, publications retirées du site, adresse e-mail libérée. */

/** Efface le CV hébergé sur le site ; un CV venu d'une autre adresse web est ignoré. */
export async function removeHostedCv(profileId: string, cvUrl: string | null) {
  if (cvUrl === cvRoute(profileId) && process.env.BLOB_READ_WRITE_TOKEN) {
    await del(cvBlobPath(profileId)).catch((e) => console.error("[cv] suppression Blob impossible", e));
  }
}

export async function supprimerCompte(userId: string, email?: string) {
  const profile = await db.profile.findUnique({ where: { userId }, select: { id: true, visibility: true, cvUrl: true, photo: true } });
  if (profile) {
    await removeHostedCv(profile.id, profile.cvUrl);
    await effacer(profile.photo);
    // Documents joints à ses publications ; les articles de la rédaction restent en place.
    const joints = await db.content.findMany({ where: { ownerProfileId: profile.id, type: { not: "ARTICLE" }, OR: [{ document: { not: null } }, { cover: { not: null } }] }, select: { document: true, cover: true } });
    await Promise.all(joints.flatMap((j) => [effacer(j.document), effacer(j.cover)]));
  }
  const visibility = ((profile?.visibility as Record<string, unknown> | null) ?? {}) as Record<string, unknown>;

  await db.$transaction([
    db.user.update({
      where: { id: userId },
      data: {
        status: "DELETED",
        email: `deleted-${userId}@anonyme.invalid`,
        emailVerified: null,
        name: null,
        image: null,
        passwordHash: null,
        twoFactorSecret: null,
      },
    }),
    db.session.deleteMany({ where: { userId } }),
    db.alert.deleteMany({ where: { userId } }),
    db.favorite.deleteMany({ where: { userId } }),
    db.application.deleteMany({ where: { userId } }),
    db.message.deleteMany({ where: { OR: [{ fromUserId: userId }, { toUserId: userId }] } }),
    db.eventRsvp.deleteMany({ where: { userId } }),
    ...(email ? [db.subscriber.deleteMany({ where: { email } })] : []),
    db.report.deleteMany({ where: { reporterId: userId } }),
    db.userBlock.deleteMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } }),
    db.recommendation.deleteMany({ where: { authorId: userId } }),
    ...(profile
      ? [
          db.hostingOffer.deleteMany({ where: { profileId: profile.id } }),
          db.education.deleteMany({ where: { profileId: profile.id } }),
          db.companyDetails.deleteMany({ where: { profileId: profile.id } }),
          db.associationDetails.deleteMany({ where: { profileId: profile.id } }),
          db.artistDetails.deleteMany({ where: { profileId: profile.id } }),
          db.recommendation.deleteMany({ where: { profileId: profile.id } }),
          db.profileKeyword.deleteMany({ where: { profileId: profile.id } }),
          db.content.updateMany({ where: { ownerProfileId: profile.id, type: { not: "ARTICLE" } }, data: { cover: null, coverCredit: null, coverSource: null, document: null, documentTitle: null, documentSize: null } }),
          db.content.updateMany({ where: { ownerProfileId: profile.id, type: { not: "ARTICLE" }, status: { in: ["PUBLISHED", "IN_MODERATION", "DRAFT", "SCHEDULED"] } }, data: { status: "ARCHIVED" } }),
          db.profile.update({
            where: { id: profile.id },
            data: {
              displayName: "Ancien membre", slug: `ancien-membre-${profile.id}`, proVerifiedAt: null,
              visibility: { ...visibility, directory: false },
              cvUrl: null, cvPublished: false, phone: null, photo: null, bio: null, headline: null, officialTitle: null, website: null, socials: Prisma.DbNull,
              city: null, country: null, lat: null, lng: null,
              expertStatus: "NONE", expertDomain: null, expertPitch: null, expertModes: Prisma.DbNull, expertAt: null, helpVolunteer: false,
            },
          }),
        ]
      : []),
  ]);

  if (profile) await indexProfile(profile.id).catch(() => {});
}
