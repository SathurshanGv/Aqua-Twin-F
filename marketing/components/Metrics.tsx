import Reveal, { SectionHeading } from "./Reveal";
import { METRICS } from "@/data/subsystems";

export default function Metrics() {
  return (
    <section id="metrics" className="px-6 py-24">
      <SectionHeading
        kicker="Measured, not claimed"
        title="Model performance"
        blurb="Held-out evaluation on real pond telemetry and species-informed generation — the numbers behind the product."
      />
      <div className="mx-auto mt-14 grid max-w-5xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {METRICS.map((m, i) => (
          <Reveal key={m.label} delay={i % 3}>
            <div className="glass h-full rounded-2xl p-6 text-center">
              <p className="font-mono text-xs uppercase tracking-widest text-dim">{m.label}</p>
              <p className="mt-2 text-4xl font-bold text-aqua">{m.primary}</p>
              <p className="mt-1 font-mono text-xs text-dim">{m.secondary}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
