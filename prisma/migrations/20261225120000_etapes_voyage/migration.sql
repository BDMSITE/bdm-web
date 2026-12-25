-- Voyage animé de l'accueil : chaque étape est une campagne de la régie.
ALTER TYPE "BannerSlot" ADD VALUE 'VOYAGE';
ALTER TABLE "Banner" ADD COLUMN "place" TEXT,
ADD COLUMN "rank" INTEGER,
ADD COLUMN "photoCredit" TEXT,
ADD COLUMN "photoSource" TEXT;
