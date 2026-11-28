import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import PageHero from "@/components/PageHero";
import SectionHeading from "@/components/SectionHeading";
import { Icon } from "@/components/icons";
import { FadeIn, Stagger, StaggerItem } from "@/components/motion";
import ContactForm from "@/app/(site)/contact/ContactForm";
import { internships as i } from "@/lib/content";

export const metadata: Metadata = pageMetadata({
  title: "Psychology Internships in Chennai",
  description:
    "Supervised psychology internships in Chennai for school students, undergraduates, postgraduates and budding psychologists. Online and offline tracks.",
  path: "/internships",
});

export default function InternshipsPage() {
  return (
    <>
      <PageHero kicker={i.kicker} title={i.title} intro={i.intro}>
        <FadeIn delay={0.25} className="mt-8 flex flex-wrap gap-3">
          <a href="#apply" className="btn btn-gold">
            {i.button}
          </a>
          <a href="#tracks" className="btn btn-outline-light">
            See the tracks
          </a>
        </FadeIn>
      </PageHero>

      {/* Who can apply */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <SectionHeading kicker="Who can apply" title="From Grade 9 to your first years in practice" center />
        <Stagger as="ul" className="mt-10 grid gap-5 md:grid-cols-3">
          {i.whoFor.map((w) => (
            <StaggerItem key={w.title} className="card p-6 md:p-8">
              <span className="icon-badge">
                <Icon name={w.icon} />
              </span>
              <h3 className="mt-5 font-serif text-xl leading-snug">{w.title}</h3>
              <p className="mt-2 leading-relaxed text-navy/80">{w.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* What you will learn */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:py-20">
          <SectionHeading
            kicker="What you will learn"
            title="From textbook theory to real practice"
            className="lg:sticky lg:top-28 lg:self-start"
          />
          <Stagger as="ul" className="divide-y divide-line">
            {i.learn.map((l) => (
              <StaggerItem key={l.title} className="flex gap-5 py-5 first:pt-0 last:pb-0">
                <span className="icon-badge">
                  <Icon name={l.icon} />
                </span>
                <span>
                  <span className="block font-serif text-lg font-semibold text-navy">{l.title}</span>
                  <span className="mt-1 block leading-relaxed text-navy/80">{l.body}</span>
                </span>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Tracks */}
      <section id="tracks" className="mx-auto max-w-6xl scroll-mt-28 px-6 py-16 lg:py-20">
        <SectionHeading kicker="Our internship tracks" title="Three tracks, one for each stage" center />
        <Stagger as="ol" className="mt-10 grid gap-5 lg:grid-cols-3">
          {i.tracks.map((t, n) => (
            <StaggerItem
              key={t.name}
              className={`flex flex-col rounded-xl p-6 md:p-8 ${
                n === 1 ? "speckle relative overflow-hidden bg-navy text-white" : "card"
              }`}
            >
              <span className={`font-serif text-4xl font-semibold ${n === 1 ? "text-white/20" : "text-navy/15"}`}>
                {String(n + 1).padStart(2, "0")}
              </span>
              <p className={`kicker mt-4 ${n === 1 ? "text-gold" : "text-brass"}`}>{t.audience}</p>
              <h3 className={`mt-1 font-serif text-2xl leading-snug ${n === 1 ? "text-white" : ""}`}>{t.name}</h3>
              <ul className="mt-4 flex flex-wrap gap-2">
                {[t.duration, t.format].filter(Boolean).map((tag) => (
                  <li
                    key={tag}
                    className={`rounded-full px-3 py-1 text-sm font-medium ${
                      n === 1 ? "bg-white/10 text-white" : "bg-mist text-navy"
                    }`}
                  >
                    {tag}
                  </li>
                ))}
              </ul>
              <p className={`mt-4 leading-relaxed ${n === 1 ? "text-white/80" : "text-navy/80"}`}>{t.body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* Why intern with us + school students applying abroad */}
      <section className="bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-16 lg:grid-cols-2 lg:py-20">
          <FadeIn className="card p-8 md:p-10">
            <p className="kicker text-brass">Why intern with us</p>
            <ul className="mt-5 space-y-3">
              {i.why.map((w) => (
                <li key={w} className="flex gap-3 leading-relaxed text-navy/85">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold/20 text-brass">
                    <Icon name="check" className="h-3.5 w-3.5" />
                  </span>
                  {w}
                </li>
              ))}
            </ul>
          </FadeIn>
          <FadeIn delay={0.1} className="speckle relative overflow-hidden rounded-xl bg-navy p-8 text-white md:p-10">
            <p className="kicker relative text-gold">{i.abroad.title}</p>
            <p className="relative mt-4 leading-relaxed text-white/80">{i.abroad.intro}</p>
            <ul className="relative mt-5 space-y-3">
              {i.abroad.points.map((p) => (
                <li key={p} className="flex gap-3 leading-relaxed">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-gold/50 text-gold">
                    <Icon name="check" className="h-3.5 w-3.5" />
                  </span>
                  {p}
                </li>
              ))}
            </ul>
          </FadeIn>
        </div>
      </section>

      {/* How it works + application form */}
      <section id="apply" className="mx-auto grid max-w-6xl scroll-mt-28 gap-10 px-6 py-16 lg:grid-cols-[0.8fr_1.2fr] lg:py-20">
        <div>
          <SectionHeading kicker="How it works" title="Five steps from application to certificate" />
          <ol className="mt-8 space-y-5">
            {i.steps.map((s, n) => (
              <li key={s.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-brass/40 font-serif font-semibold text-brass">
                  {n + 1}
                </span>
                <span>
                  <span className="block font-serif text-lg font-semibold text-navy">{s.title}</span>
                  <span className="block leading-relaxed text-navy/80">{s.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <FadeIn className="card p-6 md:p-10">
          <p className="kicker text-brass">Apply</p>
          <h2 className="mt-3 font-serif text-2xl">Tell us about yourself</h2>
          {/* Matches section 10 of the Privacy Policy: minors contact us through a parent or guardian */}
          <p className="mt-4 rounded-lg bg-mist p-4 text-[0.95rem] leading-relaxed text-navy/85">
            <span className="font-semibold text-navy">School students under 18:</span> please ask a parent or guardian to fill in
            this form for you.
          </p>
          <div className="mt-8">
            <ContactForm
              defaultTopic={i.topic}
              organisationLabel="School, college or organisation (optional)"
              messagePlaceholder="Your course and year, the track that interests you, and your preferred dates and format."
              submitLabel="Send application"
            />
          </div>
        </FadeIn>
      </section>
    </>
  );
}
