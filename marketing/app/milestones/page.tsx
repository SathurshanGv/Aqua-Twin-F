import type { Metadata } from "next";
import { CalendarDays, CheckCircle2, Clock, Hourglass } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Reveal from "@/components/Reveal";
import { MILESTONES, type MilestoneStatus } from "@/data/academic";

export const metadata: Metadata = {
  title: "Project Milestones — AquaTwin",
  description: "The AquaTwin research timeline from proposal to viva.",
};

const STATUS: Record<MilestoneStatus, { label: string; cls: string; dot: string; icon: typeof Clock }> = {
  done: { label: "Completed", cls: "text-teal-300 bg-teal-400/15", dot: "bg-teal-400", icon: CheckCircle2 },
  pending: { label: "Pending", cls: "text-amber-300 bg-amber-400/15", dot: "bg-amber-400", icon: Hourglass },
  upcoming: { label: "Upcoming", cls: "text-aqua bg-aqua/15", dot: "bg-aqua", icon: Clock },
};

export default function MilestonesPage() {
  const total = MILESTONES.reduce((s, m) => s + m.marks, 0);
  const earned = MILESTONES.filter((m) => m.status === "done").reduce((s, m) => s + m.marks, 0);
  const done = MILESTONES.filter((m) => m.status === "done").length;
  const pct = Math.round((earned / total) * 100);

  return (
    <>
      <PageHeader
        kicker="Timeline"
        title="Project Milestones"
        blurb="Tracking the research through the academic calendar — from the proposal to the final viva."
      />

      {/* progress summary */}
      <section className="px-6">
        <Reveal className="glass mx-auto max-w-4xl rounded-3xl p-7">
          <div className="grid gap-6 sm:grid-cols-3">
            <div className="text-center">
              <p className="text-3xl font-bold text-aqua">{done}/{MILESTONES.length}</p>
              <p className="mt-1 font-mono text-xs uppercase tracking-wider text-dim">Milestones done</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-aqua">{earned}%</p>
              <p className="mt-1 font-mono text-xs uppercase tracking-wider text-dim">Marks completed</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-aqua">{total}%</p>
              <p className="mt-1 font-mono text-xs uppercase tracking-wider text-dim">Marks allocated</p>
            </div>
          </div>
          <div className="mt-6">
            <div className="flex justify-between font-mono text-xs text-dim">
              <span>Overall progress</span>
              <span className="text-aqua">{pct}%</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line/50">
              <div className="h-full rounded-full bg-gradient-to-r from-aqua to-teal" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </Reveal>
      </section>

      {/* alternating timeline */}
      <section className="px-6 py-20">
        <div className="relative mx-auto max-w-5xl">
          <div className="absolute top-0 bottom-0 left-5 w-px bg-gradient-to-b from-aqua/50 via-line to-transparent md:left-1/2" />
          <div className="space-y-10">
            {MILESTONES.map((m, i) => {
              const st = STATUS[m.status];
              const left = i % 2 === 0;
              return (
                <Reveal key={m.title} delay={i % 2}>
                  <div className="relative md:grid md:grid-cols-2 md:gap-12">
                    <span
                      className={`absolute top-6 left-5 z-10 h-3.5 w-3.5 -translate-x-1/2 rounded-full ring-4 ring-abyss md:left-1/2 ${st.dot}`}
                    />
                    <div className={`pl-12 md:pl-0 ${left ? "md:col-start-1 md:text-right" : "md:col-start-2"}`}>
                      <article className="glass rounded-2xl p-6 text-left">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs text-aqua">Step {String(i + 1).padStart(2, "0")}</span>
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-xs font-medium ${st.cls}`}>
                            <st.icon className="h-3.5 w-3.5" /> {st.label}
                          </span>
                        </div>
                        <h2 className="mt-3 text-lg font-semibold text-ink">{m.title}</h2>
                        <p className="mt-2 text-sm leading-6 text-dim">{m.detail}</p>
                        <div className="mt-4 flex items-center justify-between border-t border-line pt-4 font-mono text-xs">
                          <span className="flex items-center gap-1.5 text-dim">
                            <CalendarDays className="h-3.5 w-3.5 text-aqua" /> {m.date}
                          </span>
                          <span className="text-dim">
                            Marks <span className="font-bold text-aqua">{m.marks}%</span>
                          </span>
                        </div>
                      </article>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
