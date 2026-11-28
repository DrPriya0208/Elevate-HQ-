import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Image from "next/image";
import CtaBand from "@/components/CtaBand";
import Pinboard from "@/components/team/Pinboard";
import { getActiveTeam, toTeamCard } from "@/lib/team";
import PageHero from "@/components/PageHero";
import SectionHeading from "@/components/SectionHeading";
import { Icon } from "@/components/icons";
import { FadeIn, Stagger, StaggerItem } from "@/components/motion";
import CoverImage from "@/components/CoverImage";
import Link from "next/link";
import { about, coFounder as coFounderText, founder as founderText, internships, values } from "@/lib/content";
import { getFounders, type Founder } from "@/lib/founders";

export const metadata: Metadata = pageMetadata({
  title: `About ${founderText.name}, Psychologist in Chennai`,
  description: `Meet founder ${founderText.name}, organisational and maritime psychologist and certified PoSH trainer, and co-founder ${coFounderText.name}. Elevate HQ, Chennai.`,
  path: "/about",
});

/** The founder's photo, or the first letter of the name until a photo is uploaded in the admin. */
function FounderFace({ f }: { f: Founder }) {
  return f.photo ? (
    <CoverImage
      src={f.photo}
      alt={`Photo of ${f.name}`}
      sizes="96px"
      className="h-20 w-20 shrink-0 rounded-full object-cover ring-4 ring-gold/25 md:h-24 md:w-24"
    />
  ) : (
    <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-navy font-serif text-3xl font-semibold text-gold ring-4 ring-gold/25 md:h-24 md:w-24">
      {f.name.charAt(0)}
    </span>
  );
}

function LinkedInButton({ f }: { f: Founder }) {
  if (!f.linkedin) return null;
  return (
    <div className="mt-auto pt-8">
      <a
        href={f.linkedin}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${f.name}'s LinkedIn profile, opens in a new tab`}
        className="btn btn-navy"
      >
        LinkedIn profile
      </a>
    </div>
  );
}

// Rebuilt at most hourly; editing a founder or team member in the admin refreshes it at once
export const revalidate = 3600;

export default async function AboutPage() {
  const [team, founders] = await Promise.all([getActiveTeam(), getFounders()]);
  const founder = founders.founder;
  const coFounder = founders["co-founder"];
  return (
    <>
      <PageHero kicker="About Elevate HQ" title={about.title} intro={about.storyBelief} />

      {/* Story */}
      <section className="mx-auto grid max-w-6xl gap-14 px-6 py-16 lg:py-20 md:grid-cols-[0.85fr_1.15fr]">
        <FadeIn className="md:sticky md:top-28 md:self-start">
          <div className="card relative overflow-hidden p-10">
            <Image
              src="/elevatehq-logo-dark-playfair.svg"
              width={320}
              height={320}
              alt="Elevate HQ logo"
              priority
              className="relative mx-auto h-auto w-full max-w-[18rem]"
            />
          </div>
        </FadeIn>

        <div>
          <SectionHeading kicker="Our story" title="Every person deserves to feel mentally strong" />
          <FadeIn delay={0.1} className="mt-8 space-y-5">
            {about.story.map((p) => (
              <p key={p} className="font-serif text-[1.15rem] leading-[1.8]">
                {p}
              </p>
            ))}
          </FadeIn>
        </div>
      </section>

      {/* Mission and vision */}
      <section className="mx-auto max-w-6xl px-6 pb-16 lg:pb-20">
        <Stagger as="div" className="grid gap-6 md:grid-cols-2">
          <StaggerItem as="div" className="speckle relative overflow-hidden rounded-xl bg-navy p-8 text-white md:p-10">
            <span className="relative flex h-12 w-12 items-center justify-center rounded-full border border-gold/50 text-gold">
              <Icon name="compass" />
            </span>
            <p className="kicker relative mt-6 text-gold">Our mission</p>
            <p className="relative mt-3 font-serif text-2xl font-semibold leading-snug">{about.mission}</p>
          </StaggerItem>
          <StaggerItem as="div" className="card relative overflow-hidden p-8 md:p-10">
            <span className="icon-badge">
              <Icon name="sun" />
            </span>
            <p className="kicker mt-6 text-brass">Our vision</p>
            <p className="mt-3 font-serif text-2xl font-semibold leading-snug text-navy">{about.vision}</p>
          </StaggerItem>
        </Stagger>
      </section>

      {/* Values */}
      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
          <SectionHeading
            kicker="Our values"
            title="E-L-E-V-A-T-E H-Q"
            intro="The values behind our name, and behind every session, assessment and programme."
            center
          />
          <Stagger as="ul" className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {values.map((v, i) => (
              <StaggerItem key={`${v.letter}-${i}`} className="card card-hover flex items-start gap-5 p-6">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-navy font-serif text-3xl font-semibold text-gold">
                  {v.letter}
                </span>
                <span>
                  <span className="block font-serif text-lg font-semibold text-navy">{v.title}</span>
                  <span className="mt-1 block leading-relaxed text-navy/75">{v.body}</span>
                </span>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* Team */}
      <section className="mx-auto max-w-6xl px-6 py-16 lg:py-20">
        <SectionHeading kicker="Our team" title="Science and compassion, strategy and reach" center />
        <div className="mt-10 grid gap-6 lg:grid-cols-2 lg:items-start">
          <FadeIn className="card card-hover flex flex-col p-8 md:p-10">
            <div className="flex items-center gap-5">
              <FounderFace f={founder} />
              <div>
                <p className="text-sm font-semibold text-brass">{founder.role}</p>
                <h3 className="mt-1 font-serif text-2xl">{founder.name}</h3>
              </div>
            </div>
            {/* Lines typed in the admin can repeat, so list keys include the position */}
            {founder.tags.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2">
                {founder.tags.map((t, i) => (
                  <li key={`${i}-${t}`} className="rounded-full bg-mist px-3 py-1.5 text-sm font-medium text-navy">
                    {t}
                  </li>
                ))}
              </ul>
            )}
            {founder.qualifications.length > 0 && (
              <>
                <p className="kicker mt-8 text-brass">Qualifications and certifications</p>
                <ul className="mt-4 space-y-2.5">
                  {founder.qualifications.map((q, i) => (
                    <li key={`${i}-${q}`} className="flex gap-3 leading-relaxed text-navy/85">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold/20 text-brass">
                        <Icon name="award" className="h-3.5 w-3.5" />
                      </span>
                      {q}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {founder.alsoOffered && (
              <p className="mt-6 rounded-xl bg-mist p-4 text-[0.95rem] leading-relaxed text-navy/85">
                <span className="font-semibold text-navy">Also offered: </span>
                {founder.alsoOffered}
              </p>
            )}
            <LinkedInButton f={founder} />
          </FadeIn>

          <FadeIn delay={0.1} className="card card-hover flex flex-col p-8 md:p-10">
            <div className="flex items-center gap-5">
              <FounderFace f={coFounder} />
              <div>
                <p className="text-sm font-semibold text-brass">{coFounder.role}</p>
                <h3 className="mt-1 font-serif text-2xl">{coFounder.name}</h3>
              </div>
            </div>
            {coFounder.headline && <p className="mt-6 font-semibold text-navy">{coFounder.headline}</p>}
            {coFounder.bio.length > 0 && (
              <div className="mt-4 space-y-4 leading-relaxed text-navy/85">
                {coFounder.bio.map((p, i) => (
                  <p key={`${i}-${p}`}>{p}</p>
                ))}
              </div>
            )}
            {coFounder.tags.length > 0 && (
              <>
                <p className="kicker mt-8 text-brass">Areas of strength</p>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {coFounder.tags.map((s, i) => (
                    <li key={`${i}-${s}`} className="rounded-full bg-mist px-3 py-1.5 text-sm font-medium text-navy">
                      {s}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <LinkedInButton f={coFounder} />
          </FadeIn>
        </div>

        {/* Wider team, managed in /admin/team. Hidden entirely until a member is shown. */}
        {team.length > 0 && (
          <div className="mt-16">
            <h3 className="text-center font-serif text-2xl md:text-3xl">The people you will work with</h3>
            <Pinboard team={team.map(toTeamCard)} />
          </div>
        )}
      </section>

      {/* Internships: general enquiries only until the programme details are confirmed (lib/content.ts) */}
      <section id="internships" className="scroll-mt-28 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-16 lg:grid-cols-[0.75fr_1.25fr] lg:items-center lg:py-20">
          <div>
            <SectionHeading kicker={internships.kicker} title={internships.title} intro={internships.intro} />
            <FadeIn delay={0.1}>
              <Link href={`/contact?topic=${encodeURIComponent(internships.topic)}`} className="btn btn-navy mt-8">
                {internships.button}
              </Link>
            </FadeIn>
          </div>

          <FadeIn delay={0.1} className="card grid gap-8 p-8 sm:grid-cols-2 md:p-10">
            <div>
              <span className="icon-badge">
                <Icon name="students" />
              </span>
              <p className="kicker mt-6 text-brass">Who can apply</p>
              <ul className="mt-4 space-y-2.5">
                {internships.whoFor.map((w) => (
                  <li key={w} className="flex gap-3 leading-relaxed text-navy/85">
                    <span aria-hidden className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
                    {w}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <span className="icon-badge">
                <Icon name="pencil" />
              </span>
              <p className="kicker mt-6 text-brass">How to apply</p>
              <ol className="mt-4 space-y-3">
                {internships.steps.map((step, n) => (
                  <li key={step} className="flex gap-3 leading-relaxed text-navy/85">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-brass/40 text-xs font-semibold text-brass">
                      {n + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          </FadeIn>
        </div>
      </section>

      <CtaBand />
    </>
  );
}
