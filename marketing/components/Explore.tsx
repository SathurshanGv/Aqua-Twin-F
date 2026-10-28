import Link from "next/link";
import { ArrowRight, CalendarCheck, Database, FolderOpen, Users } from "lucide-react";
import Reveal, { SectionHeading } from "./Reveal";

const PAGES = [
  { href: "/datasets", icon: Database, title: "Datasets & Sources", desc: "Five real data sources, their records, provenance and how each one feeds a module." },
  { href: "/milestones", icon: CalendarCheck, title: "Project Milestones", desc: "The academic timeline, from proposal to viva, with marks and progress." },
  { href: "/resources", icon: FolderOpen, title: "Academic Resources", desc: "Proposal, documentation, individual reports and presentation slides." },
  { href: "/team", icon: Users, title: "Research Team", desc: "The supervisors and members behind Aquavolt and Aqua Twin." },
];

export default function Explore() {
  return (
    <section id="explore" className="px-6 py-24 bg-deep/60">
      <SectionHeading
        kicker="Research"
        title="Explore the Research"
        blurb="Detailed pages for the data, the timeline, the deliverables and the people."
      />
      <div className="mx-auto mt-14 grid max-w-6xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PAGES.map((p, i) => (
          <Reveal key={p.href} delay={i}>
            <Link
              href={p.href}
              className="glass group flex h-full flex-col rounded-2xl p-6 transition-all hover:-translate-y-1 hover:border-aqua/40"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-aqua/10">
                <p.icon className="h-5 w-5 text-aqua" />
              </div>
              <h3 className="mt-4 font-semibold text-ink">{p.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-6 text-dim">{p.desc}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-aqua">
                Open page <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
