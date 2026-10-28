import type { Metadata } from "next";
import { GraduationCap, Mail } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Reveal, { SectionHeading } from "@/components/Reveal";
import { MEMBERS, SUPERVISORS } from "@/data/academic";

export const metadata: Metadata = {
  title: "Research Team — AquaTwin",
  description: "The supervisors and research members behind AquaTwin.",
};

const initials = (name: string) =>
  name.split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

const SUBSYSTEM_STYLE = {
  Aquavolt: "text-cyan-300 bg-cyan-400/15",
  "Aqua Twin": "text-violet-300 bg-violet-400/15",
};

export default function TeamPage() {
  return (
    <>
      <PageHeader
        kicker="About us"
        title="Research Team"
        blurb="The people behind the AquaTwin ecosystem — the Aquavolt sensor edge and the Aqua Twin intelligence layer."
      />

      {/* supervisors */}
      <section className="px-6 pb-20">
        <SectionHeading kicker="Guidance" title="Supervisors" />
        <div className="mx-auto mt-12 grid max-w-4xl gap-6 sm:grid-cols-2">
          {SUPERVISORS.map((s, i) => (
            <Reveal key={s.role} delay={i}>
              <div className="glass flex h-full items-center gap-5 rounded-3xl p-6">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-aqua/10">
                  <GraduationCap className="h-8 w-8 text-aqua" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-ink">{s.name}</h3>
                  <p className="mt-0.5 text-sm text-dim">{s.role}</p>
                  {s.email && (
                    <a href={`mailto:${s.email}`} className="mt-2 inline-flex items-center gap-1.5 text-xs text-aqua">
                      <Mail className="h-3.5 w-3.5" /> {s.email}
                    </a>
                  )}
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* members */}
      <section className="px-6 py-20 bg-deep/60">
        <SectionHeading kicker="Members" title="Research Team Members" />
        <div className="mx-auto mt-12 grid max-w-6xl gap-6 md:grid-cols-3">
          {MEMBERS.map((m, i) => (
            <Reveal key={m.name} delay={i}>
              <article className="glass flex h-full flex-col items-center rounded-3xl p-7 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-aqua to-teal text-2xl font-bold text-abyss">
                  {initials(m.name)}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-ink">{m.name}</h3>
                <p className="font-mono text-[11px] uppercase tracking-wider text-dim">{m.role}</p>
                {m.subsystem && (
                  <span className={`mt-3 rounded-full px-3 py-0.5 text-xs font-medium ${SUBSYSTEM_STYLE[m.subsystem]}`}>
                    {m.subsystem}
                  </span>
                )}
                <ul className="mt-5 w-full space-y-2 border-t border-line pt-5 text-left">
                  {m.focus?.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-dim">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-aqua" /> {f}
                    </li>
                  ))}
                </ul>
              </article>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  );
}
