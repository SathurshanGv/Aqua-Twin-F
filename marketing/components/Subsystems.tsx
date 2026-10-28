import Reveal, { SectionHeading } from "./Reveal";
import { SUBSYSTEMS } from "@/data/subsystems";
import { Cpu, Smartphone } from "lucide-react";

const ICONS: Record<string, typeof Cpu> = { aquavolt: Cpu, aquatwin: Smartphone };
const ACCENT: Record<string, { ring: string; text: string; dot: string }> = {
  cyan: {
    ring: "hover:border-cyan-300/50",
    text: "text-cyan-300",
    dot: "bg-cyan-400",
  },
  violet: {
    ring: "hover:border-violet-300/50",
    text: "text-violet-300",
    dot: "bg-violet-400",
  },
};

export default function Subsystems() {
  return (
    <section id="subsystems" className="px-6 py-24">
      <SectionHeading
        kicker="Two subsystems, one ecosystem"
        title="Aquavolt × Aqua Twin"
        blurb="The edge layer senses and validates; the twin layer learns, predicts and advises."
      />
      <div className="mx-auto mt-14 grid max-w-6xl gap-8 lg:grid-cols-2">
        {SUBSYSTEMS.map((s, i) => {
          const Icon = ICONS[s.id];
          const a = ACCENT[s.accent];
          return (
            <Reveal key={s.id} delay={i}>
              <div className={`glass h-full rounded-3xl p-8 transition-colors ${a.ring}`}>
                <div className="flex items-center gap-3">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl glass`}>
                    <Icon className={`h-6 w-6 ${a.text}`} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-ink">{s.brand}</h3>
                    <p className={`font-mono text-xs uppercase tracking-widest ${a.text}`}>
                      {s.role}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-6 text-dim">{s.tagline}</p>
                <ul className="mt-6 space-y-4">
                  {s.features.map((f) => (
                    <li key={f.title} className="flex gap-3">
                      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${a.dot}`} />
                      <div>
                        <p className="text-sm font-semibold text-ink">{f.title}</p>
                        <p className="text-sm leading-6 text-dim">{f.detail}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
