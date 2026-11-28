import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import CtaBand from "@/components/CtaBand";
import PageHero from "@/components/PageHero";
import SectionHeading from "@/components/SectionHeading";
import { Icon } from "@/components/icons";
import { FadeIn, RevealText, ScaleIn, Stagger, StaggerItem } from "@/components/motion";
import { internships, services, whoChoosesUs } from "@/lib/content";

export const metadata: Metadata = pageMetadata({
  title: "Counselling, PoSH & Assessments in Chennai",
  description:
    "Counselling, psychometric assessments, PoSH compliance, leadership training, organisational and maritime psychology and student programmes. Chennai and online.",
  path: "/services",
});

export default function ServicesPage() {
  return (
    <>
      <PageHero
        kicker="Our services"
        title="Psychology, counselling, assessments and training"
        intro="Not sure which fits? Book a free introductory call and we will suggest a starting point."
      />

      <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        {/* Four per row on desktop (4 + 3), two on tablets; a short last row is centred instead of leaving gaps */}
        <Stagger as="ul" className="flex flex-wrap justify-center gap-4">
          {services.map((s) => (
            <StaggerItem key={s.slug} className="w-full sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-3rem)/4)]">
              <a href={`#${s.slug}`} className="card card-hover group flex h-full flex-col gap-3 p-6">
                <span className="icon-badge transition-colors duration-200 group-hover:border-brass group-hover:bg-gold/15">
                  <Icon name={s.slug} />
                </span>
                <span className="mt-2 font-serif text-lg font-semibold leading-snug text-navy">{s.title}</span>
                <span className="text-sm leading-relaxed text-navy/75">{s.summary}</span>
                <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-brass">
                  Learn more
                  <span aria-hidden="true" className="inline-block transition-transform duration-300 group-hover:translate-x-1">
                    →
                  </span>
                </span>
              </a>
            </StaggerItem>
          ))}
        </Stagger>

        <div className="mt-16 space-y-8 lg:mt-20">
          {services.map((s, i) => (
            <section key={s.slug} id={s.slug} className="card scroll-mt-28 overflow-clip">
              {/* Every second card puts the navy intro on the right, so the long page zigzags instead of
                  repeating one layout. Only the visual order changes: the intro stays first for phones and screen readers. */}
              <div className={`grid ${i % 2 ? "lg:grid-cols-[1.2fr_0.8fr]" : "lg:grid-cols-[0.8fr_1.2fr]"}`}>
                <div className={`speckle relative bg-navy p-8 text-white md:p-10 ${i % 2 ? "lg:order-2" : ""}`}>
                  {/* Sticky on desktop, so the intro stays beside a long list instead of leaving an empty navy column */}
                  <div className="relative lg:sticky lg:top-28">
                    <div className="flex items-center gap-4">
                      <ScaleIn className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-gold/50 text-gold">
                        <Icon name={s.slug} />
                      </ScaleIn>
                      <span className="font-serif text-4xl font-semibold text-white/15">{String(i + 1).padStart(2, "0")}</span>
                    </div>
                    <p className="kicker mt-8 text-gold">{s.audience}</p>
                    <RevealText as="h2" text={s.title} className="mt-2 font-serif text-3xl leading-tight text-white" />
                    <FadeIn delay={0.1} className="mt-5 space-y-4 leading-relaxed text-white/80">
                      {s.intro.map((p) => (
                        <p key={p}>{p}</p>
                      ))}
                    </FadeIn>
                  </div>
                </div>

                <div className="flex flex-col p-8 md:p-10">
                  <p className="kicker text-brass">{s.listTitle}</p>
                  {/* Long lists run in two columns on desktop, so the card is not much taller than its navy intro */}
                  <Stagger as="ul" className={`mt-5 ${s.details.length > 6 ? "xl:columns-2 xl:gap-x-8" : ""}`}>
                    {s.details.map((d) => (
                      <StaggerItem key={d} className="mb-3 flex break-inside-avoid gap-3 leading-relaxed text-navy/90">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold/20 text-brass">
                          <Icon name="check" className="h-3.5 w-3.5" />
                        </span>
                        {d}
                      </StaggerItem>
                    ))}
                  </Stagger>

                  {s.steps && (
                    <FadeIn className="mt-8">
                      <p className="kicker text-brass">{s.steps.title}</p>
                      <ol className="mt-4 space-y-3">
                        {s.steps.items.map((step, n) => (
                          <li key={step} className="flex gap-3 leading-relaxed text-navy/90">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-brass/50 text-xs font-semibold text-brass">
                              {n + 1}
                            </span>
                            {step}
                          </li>
                        ))}
                      </ol>
                    </FadeIn>
                  )}

                  {s.notes && (
                    <FadeIn className="mt-8 space-y-3">
                      {s.notes.map((note) => (
                        <p key={note.label} className="rounded-xl bg-mist p-4 text-[0.95rem] leading-relaxed text-navy/85">
                          <span className="font-semibold text-navy">{note.label}: </span>
                          {note.text}
                        </p>
                      ))}
                    </FadeIn>
                  )}

                  <div className="mt-auto pt-8">
                    <Link href={`/contact?topic=${encodeURIComponent(s.topic)}`} className="btn btn-navy">
                      {s.cta}
                    </Link>
                  </div>
                </div>
              </div>
            </section>
          ))}
        </div>

        <section className="mt-16 lg:mt-20">
          <SectionHeading kicker="Who we work with" title="People and organisations of every kind" center />
          <Stagger as="ul" className="mx-auto mt-10 flex max-w-4xl flex-wrap justify-center gap-3">
            {whoChoosesUs.map((w) => (
              <StaggerItem key={w} className="rounded-full border border-line bg-white px-5 py-2.5 text-[0.95rem] font-medium text-navy">
                {w}
              </StaggerItem>
            ))}
          </Stagger>
        </section>

        {/* Internships: a short pointer; the full details live on the About page (#internships) */}
        <FadeIn className="mt-16 lg:mt-20">
          <section className="card flex flex-col gap-6 p-8 md:flex-row md:items-center md:p-10">
            <span className="icon-badge">
              <Icon name="students" />
            </span>
            <div className="flex-1">
              <p className="kicker text-brass">{internships.kicker}</p>
              <h2 className="mt-1 font-serif text-2xl leading-snug">{internships.teaserTitle}</h2>
              <p className="mt-2 leading-relaxed text-navy/80">{internships.teaser}</p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Link href={`/contact?topic=${encodeURIComponent(internships.topic)}`} className="btn btn-navy">
                {internships.button}
              </Link>
              <Link
                href="/about#internships"
                className="text-[0.95rem] font-semibold text-navy underline decoration-brass underline-offset-4 hover:decoration-navy"
              >
                {internships.teaserLink}
              </Link>
            </div>
          </section>
        </FadeIn>
      </div>

      <CtaBand />
    </>
  );
}
