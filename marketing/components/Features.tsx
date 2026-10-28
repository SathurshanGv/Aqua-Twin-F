import Reveal, { SectionHeading } from "./Reveal";
import {
  BrainCircuit, FlaskConical, Gauge, LineChart, MessageSquareText,
  Radio, ShieldCheck, Waves,
} from "lucide-react";

const MODULES = [
  {
    icon: ShieldCheck, title: "Validation Gateway",
    detail: "Every reading passes nine rule gates plus a learned realism score before entering the twin.",
    bullets: ["Physics + species bands", "Spike/stuck/drift detection", "Gate 10 ML realism score"],
  },
  {
    icon: Waves, title: "Virtual DO Sensor",
    detail: "Dissolved oxygen estimated from low-cost pH and temperature probes.",
    bullets: ["RF regressor (RAS-trained)", "Tropical physics fallback", "Deployed as predict.py"],
  },
  {
    icon: LineChart, title: "Station Forecasters",
    detail: "Per-station RF + LSTM models project pond chemistry forward.",
    bullets: ["Murrel · Catla · Mud Crab", "Trained on real pond data", "6-target next-state output"],
  },
  {
    icon: FlaskConical, title: "What-if Scenarios",
    detail: "Preview the projected pond state before changing management.",
    bullets: ["Feeding · aeration · density", "Species-aware risk verdicts", "10 tropical profiles"],
  },
  {
    icon: Radio, title: "Real-time Twin",
    detail: "MongoDB-persisted state broadcast live to every connected client.",
    bullets: ["Socket.IO push updates", "Mobile app + web dashboard", "Health FSM + alerts"],
  },
  {
    icon: BrainCircuit, title: "Simulation Lab",
    detail: "Interactive sandbox driving the trained models with sliders.",
    bullets: ["All water-quality params", "Live prediction feedback", "Scenario comparison"],
  },
  {
    icon: Gauge, title: "Readiness Scoring",
    detail: "Composite score tracking stocking and harvest readiness.",
    bullets: ["Multi-factor composite", "Species-specific thresholds", "Trend-aware"],
  },
  {
    icon: MessageSquareText, title: "Gemini Advisor",
    detail: "Context-aware AI advice grounded in live pond state.",
    bullets: ["Live state grounding", "Species profile aware", "Plain-language guidance"],
  },
];

export default function Features() {
  return (
    <section id="modules" className="px-6 py-24 bg-deep/60">
      <SectionHeading
        kicker="Framework"
        title="Core Framework Modules"
        blurb="Eight interconnected intelligence engines — from the probe tip to the prediction on your phone."
      />
      <div className="mx-auto mt-14 grid max-w-6xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {MODULES.map((m, i) => (
          <Reveal key={m.title} delay={i % 4}>
            <div className="glass h-full rounded-2xl p-5 transition-colors hover:border-aqua/40">
              <m.icon className="h-6 w-6 text-aqua" />
              <h3 className="mt-3 text-sm font-semibold text-ink">{m.title}</h3>
              <p className="mt-1 text-xs leading-5 text-dim">{m.detail}</p>
              <ul className="mt-3 space-y-1">
                {m.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-1.5 font-mono text-[10px] text-dim/80">
                    <span className="h-1 w-1 rounded-full bg-aqua/70" /> {b}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
