import Link from "next/link";
import { Icon } from "@/components/icons";
import { FadeIn } from "@/components/motion";
import { internships } from "@/lib/content";

/** Short pointer to /internships, used on About and Services. The full details live on that page. */
export default function InternshipsTeaser({ className = "" }: { className?: string }) {
  return (
    <FadeIn className={className}>
      <section id="internships" className="card scroll-mt-28 flex flex-col gap-6 p-8 md:flex-row md:items-center md:p-10">
        <span className="icon-badge">
          <Icon name="students" />
        </span>
        <div className="flex-1">
          <p className="kicker text-brass">{internships.kicker}</p>
          <h2 className="mt-1 font-serif text-2xl leading-snug">{internships.teaserTitle}</h2>
          <p className="mt-2 leading-relaxed text-navy/80">{internships.teaser}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/internships" className="btn btn-navy">
            {internships.teaserLink}
          </Link>
          <Link
            href="/internships#apply"
            className="text-[0.95rem] font-semibold text-navy underline decoration-brass underline-offset-4 hover:decoration-navy"
          >
            {internships.button}
          </Link>
        </div>
      </section>
    </FadeIn>
  );
}
