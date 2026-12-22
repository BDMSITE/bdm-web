import { cache } from "react";
import { db } from "./db";
import { flag } from "./settings";

/* Tout ce qui attend une décision de l'équipe, compté une seule fois par écran
   (menu, accueil et page « Modération » lisent la même source). */

export const aFaire = cache(async () => {
  const validationPro = await flag("communaute.validation_pro");
  const [contenus, signalements, avis, experts, accueils, fichesPro] = await Promise.all([
    db.content.count({ where: { status: "IN_MODERATION" } }),
    db.report.count({ where: { status: "open" } }),
    db.recommendation.count({ where: { status: "IN_MODERATION" } }),
    db.profile.count({ where: { expertStatus: "PENDING" } }),
    db.hostingOffer.count({ where: { status: "IN_MODERATION" } }),
    validationPro ? db.profile.count({ where: { proVerifiedAt: null, user: { status: "ACTIVE", accountType: { not: "MEMBER" } } } }) : 0,
  ]);
  return { contenus, signalements, avis, experts, accueils, fichesPro, total: contenus + signalements + avis + experts + accueils + fichesPro };
});
