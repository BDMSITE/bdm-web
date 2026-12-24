import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader, SiteFooter, SectionTitle, AdSlot, LangSwitch, PageBanner } from "@/components/site/chrome";
import { EmptyState } from "@/components/site/content";
import { listContents } from "@/lib/content";
import { contentHref } from "@/lib/routes";
import { ScrollText, Users } from "lucide-react";

export const metadata: Metadata = {
  alternates: { canonical: "/en/roots", languages: { fr: "/memoire", en: "/en/roots" } },
  title: "Roots — Your Beninese heritage",
  description:
    "Benin welcomes people of African descent: nationality under Law 2024-31, memorial sites, and a diaspora network to help you come home.",
};

/* English version of the « Mémoire & racines » section, for English-speaking
   people of African descent. Only this section is translated. Factual content
   only: the law is described without invented details; memorial sites come
   from the database (MEMORY_PLACE contents). */

const STEPS = [
  { t: "Check your eligibility", d: "The law concerns people of African descent whose ancestor was deported through the slave trade." },
  { t: "Gather your evidence", d: "Documents establishing your descent, as required by the official procedure." },
  { t: "Apply online", d: "Applications are filed on the official portal of the Beninese State." },
  { t: "Follow the official process", d: "Review and decision are handled by the Beninese authorities." },
];

export default async function RootsPage() {
  const places = await listContents({ types: ["MEMORY_PLACE"], take: 6 });

  return (
    <div lang="en">
      <SiteHeader />

      <PageBanner
        ton="jaune"
        pre="Your Beninese"
        em="roots"
        desc="Benin has opened a path to nationality for people of African descent. From the memorial sites of the slave trade to a diaspora network: this is where the journey home begins."
      >
        <Link href="/en/join" className="rounded bg-primary-darker px-5 py-3 text-[0.95rem] font-bold text-white hover:bg-primary-dark">Join the network</Link>
        <Link href="/en/community" className="rounded border-2 border-ink px-5 py-2.5 text-[0.95rem] font-bold hover:bg-ink hover:text-white">The community</Link>
        <LangSwitch fr="/memoire" en="/en/roots" current="en" />
      </PageBanner>

      <main lang="en" className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-10">
            <section>
              <SectionTitle pre="Becoming a citizen: the" em="pathway" />
              <p className="leading-relaxed text-ink-2">
                Under <strong>Law No. 2024-31</strong>, Benin recognises the nationality of people of
                African descent whose ancestor was deported through the slave trade. Applications
                are made online through <a href="https://myafroorigins.bj" target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline underline-offset-4 hover:text-primary-dark">My Afro Origins</a>, the official portal of the Beninese State.
              </p>
              <ol className="mt-5 grid gap-4 sm:grid-cols-2">
                {STEPS.map((s, i) => (
                  <li key={s.t} className="bg-paper-2 p-5">
                    <span aria-hidden className="font-script text-3xl leading-none text-primary">
                      {i + 1}
                    </span>
                    <h3 className="mt-1 font-bold leading-tight">{s.t}</h3>
                    <p className="mt-1 text-sm text-ink-2">{s.d}</p>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-muted">
                This page is informational only. Eligibility criteria, required documents and decisions
                are set by the Beninese authorities on the official portal.
              </p>
            </section>

            <section>
              <SectionTitle pre="Walk where they" em="walked" href={places.total > places.items.length ? "/memoire" : undefined} voir="See all" />
              {places.items.length === 0 ? (
                <EmptyState
                  title="Memorial sites are being documented"
                  text="The editorial team is preparing the first memorial sites. They will appear here once published."
                  href="/memoire"
                  cta="See the French section"
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-3">
                  {places.items.map((p) => (
                    <article key={p.id} className="bg-paper-2">
                      {p.cover && (
                        <div className="relative aspect-[4/3] overflow-hidden bg-line">
                          <Image src={p.cover} alt="" fill unoptimized sizes="(min-width: 640px) 16rem, 100vw" className="photo-cadree" />
                        </div>
                      )}
                      <div className="p-5">
                        <p className="card-location">{[p.city, p.country].filter(Boolean).join(" · ")}</p>
                        <h3 className="mt-1 font-bold leading-tight">
                          <Link href={contentHref(p.type, p.slug)} className="hover:text-primary">{p.title}</Link>
                        </h3>
                        {p.excerpt && <p className="mt-1 line-clamp-3 text-sm text-ink-2">{p.excerpt}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <p className="mt-3 text-xs text-muted">Site pages are in French.</p>
            </section>

            <section className="grid gap-6 sm:grid-cols-2">
              {[
                { t: "Memory & roots", d: "The French section: memorial sites and practical guidance.", i: ScrollText, href: "/memoire" },
                { t: "A living network", d: "Members, associations and events of the Beninese diaspora.", i: Users, href: "/communaute" },
              ].map((b) => (
                <article key={b.t} className="bg-paper-2 p-6">
                  <b.i aria-hidden className="h-7 w-7 text-primary" strokeWidth={2.2} />
                  <h2 className="mt-2 font-display text-lg font-bold">{b.t}</h2>
                  <p className="mt-1 text-sm text-ink-2">{b.d}</p>
                  <Link href={b.href} className="mt-3 inline-block whitespace-nowrap text-[0.95rem] font-bold text-primary underline decoration-2 underline-offset-4 hover:text-primary-dark">
                    Explore
                  </Link>
                </article>
              ))}
            </section>
          </div>

          <aside className="space-y-8">
            <div className="bg-primary-faint p-6">
              <h3 className="section-title text-xl">
                Get in <em>touch</em>
              </h3>
              <p className="mt-2 text-sm text-ink-2">
                Questions about the site or the network? Write to us through the contact form —
                your e-mail address is never displayed.
              </p>
              <Link href="/contact" className="mt-3 block w-full rounded bg-primary px-4 py-3 text-center text-[0.95rem] font-bold text-white hover:bg-primary-dark">
                Contact form
              </Link>
            </div>
            <AdSlot slot="SIDE" section="en" />
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
