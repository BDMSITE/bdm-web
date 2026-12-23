import { enLigne } from "@/lib/en-ligne";
import { db } from "@/lib/db";
import { buildIcs, pasTermine } from "@/lib/temps";
import { SITE_URL } from "@/lib/site-url";
import { maintenance } from "@/lib/settings";

/* Calendrier iCal de tous les événements à venir : abonnable dans Google Agenda, Apple
   Calendrier ou Outlook (« S'abonner à un calendrier » avec cette adresse). */
export const revalidate = 900;

export async function GET() {
  /* Site fermé aux visiteurs : calendrier vide, comme le flux et le sitemap. */
  const ferme = (await maintenance()).on;
  const items = await db.content.findMany({
    where: { type: "EVENT", ...enLigne(), event: pasTermine() },
    include: { event: true },
    orderBy: { event: { startsAt: "asc" } },
    take: ferme ? 0 : 300,
  });
  const ics = buildIcs(
    items.flatMap((c) =>
      c.event
        ? [{
            uid: `${c.id}@beninois-du-monde`,
            title: c.title,
            description: c.excerpt ?? undefined,
            location: c.event.isOnline ? "En ligne" : [c.event.venue, c.city, c.country].filter(Boolean).join(", "),
            url: `${SITE_URL}/agenda/${c.slug}`,
            startsAt: c.event.startsAt,
            endsAt: c.event.endsAt, timezone: c.event.timezone,
            updatedAt: c.updatedAt,
          }]
        : [],
    ),
    "Béninois du Monde — Agenda",
  );
  return new Response(ics, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "public, max-age=900" } });
}
