import { headers } from "next/headers";
import { db } from "./db";

/* Limitation de tentatives sans service externe : un compteur par clé
   (action + IP ou e-mail) dans Postgres, fenêtre glissante simple. */

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "inconnue").split(",")[0].trim();
}

/** Une seule requête : des envois simultanés ne passent plus sous la limite. */
export async function rateLimit(key: string, max: number, windowSec: number): Promise<boolean> {
  const [row] = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" (key, "windowStart", count) VALUES (${key}, now() AT TIME ZONE 'UTC', 1)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN "RateLimit"."windowStart" < (now() AT TIME ZONE 'UTC') - make_interval(secs => ${windowSec}::int) THEN 1 ELSE LEAST("RateLimit".count, ${max}::int) + 1 END,
      "windowStart" = CASE WHEN "RateLimit"."windowStart" < (now() AT TIME ZONE 'UTC') - make_interval(secs => ${windowSec}::int) THEN now() AT TIME ZONE 'UTC' ELSE "RateLimit"."windowStart" END
    RETURNING count`;
  return (row?.count ?? 1) <= max;
}

export async function purgeRateLimits() {
  await db.rateLimit.deleteMany({ where: { windowStart: { lt: new Date(Date.now() - 864e5) } } });
}
