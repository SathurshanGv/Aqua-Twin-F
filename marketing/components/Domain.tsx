import Reveal, { SectionHeading } from "./Reveal";
import { CheckCircle2 } from "lucide-react";

const OBJECTIVES = [
  "Validate incoming sensor readings through a multi-gate rule engine plus a learned realism score.",
  "Estimate dissolved oxygen virtually from low-cost pH and temperature probes.",
  "Forecast pond chemistry per station using RF + LSTM models trained on real pond data.",
  "Predict outcomes of management decisions through species-aware what-if scenarios.",
  "Deliver species-aware guidance through a mobile digital twin with a Gemini advisor.",
  "Integrate the ESP32 edge, validation gateway and mobile twin into one ecosystem.",
];

const MODULES = [
  { module: "Sensor Edge", goal: "Acquire reliable pond readings", model: "ESP32 + median filter", data: "Live pond" },
  { module: "Validation", goal: "Reject implausible data", model: "9 rule gates + RF realism", data: "Guntur Pondsdata" },
  { module: "Virtual DO", goal: "Estimate dissolved oxygen", model: "RF regressor + fallback", data: "RAS logs" },
  { module: "Station Forecast", goal: "Project pond chemistry", model: "RF + LSTM ×3", data: "92k+ readings" },
  { module: "Scenarios", goal: "What-if decision support", model: "Tropical RF models", data: "Species profiles" },
];

export default function Domain() {
  return (
    <section id="domain" className="px-6 py-24 bg-deep/60">
      <SectionHeading
        kicker="Project domain"
        title="Domain & Methodology"
        blurb="Bridging IoT telemetry and predictive aquaculture intelligence."
      />
      <div className="mx-auto mt-14 grid max-w-6xl gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Reveal>
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold text-ink">Literature Survey</h3>
              <p className="mt-2 text-sm leading-7 text-dim">
                Aquaculture monitoring has largely relied on manual water testing
                and single-threshold alarms. Existing IoT systems stream sensor
                values but rarely verify whether those values are plausible, and
                almost none convert low-cost pH/temperature probes into
                predictive, species-aware intelligence for small-scale tropical
                ponds.
              </p>
            </div>
          </Reveal>
          <Reveal delay={1}>
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold text-ink">Research Gap</h3>
              <p className="mt-2 text-sm leading-7 text-dim">
                Existing work treats sensing, validation and prediction as
                isolated problems. Few systems integrate a hardened sensor edge,
                a learned data-quality gate and a digital twin — and no public
                telemetry dataset exists for mud-crab culture, a high-value
                tropical species.
              </p>
            </div>
          </Reveal>
          <Reveal delay={2}>
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold text-ink">Research Problem</h3>
              <p className="mt-2 text-sm leading-7 text-dim">
                Small-scale farmers need decision support they can trust: sensor
                drift silently corrupts readings, dissolved oxygen is too
                expensive to measure directly, and fragmented tools force
                farmers to rely on intuition rather than integrated,
                species-aware intelligence.
              </p>
            </div>
          </Reveal>
        </div>

        <div className="space-y-6">
          <Reveal delay={1}>
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold text-ink">Research Objectives</h3>
              <ul className="mt-3 space-y-2.5">
                {OBJECTIVES.map((o) => (
                  <li key={o} className="flex gap-2.5 text-sm leading-6 text-dim">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={2}>
            <div className="glass rounded-2xl p-6">
              <h3 className="text-lg font-semibold text-ink">Methodology</h3>
              <p className="mt-2 text-sm leading-7 text-dim">
                A multi-module pipeline: the ESP32 edge publishes filtered pH and
                temperature to ThingSpeak; the gateway validates every reading
                through nine named rule gates and a per-station RandomForest
                realism classifier, then a regressor estimates dissolved oxygen.
                Validated records persist to MongoDB, broadcast over Socket.IO,
                and feed station-specific RF/LSTM forecasters and
                species-profile scenario models — surfaced through the Expo
                mobile twin and Gemini advisor.
              </p>
            </div>
          </Reveal>
        </div>
      </div>

      {/* module summary table */}
      <Reveal className="mx-auto mt-10 max-w-6xl">
        <div className="glass overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-aqua">
                <th className="px-5 py-3">Module</th>
                <th className="px-5 py-3">Objective</th>
                <th className="px-5 py-3">Model</th>
                <th className="px-5 py-3">Dataset</th>
              </tr>
            </thead>
            <tbody>
              {MODULES.map((m) => (
                <tr key={m.module} className="border-b border-line/50 last:border-0">
                  <td className="px-5 py-3 font-semibold text-ink">{m.module}</td>
                  <td className="px-5 py-3 text-dim">{m.goal}</td>
                  <td className="px-5 py-3 font-mono text-xs text-aqua">{m.model}</td>
                  <td className="px-5 py-3 text-dim">{m.data}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Reveal>
    </section>
  );
}
