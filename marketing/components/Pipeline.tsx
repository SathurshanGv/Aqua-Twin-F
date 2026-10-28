import Reveal, { SectionHeading } from "./Reveal";

const STEPS = [
  { lane: "edge", title: "Acquire", detail: "ESP32 reads pH + temperature every cycle — median-of-5 filter, probe fault detection.", tag: "Aquavolt" },
  { lane: "edge", title: "Publish", detail: "Dual transport — MQTT stream plus ThingSpeak REST archive (field1/field2).", tag: "Aquavolt" },
  { lane: "gate", title: "Validate", detail: "Gateway polls the feed; 9 rule gates catch physics breaks, spikes, stuck sensors and resets.", tag: "Aquavolt" },
  { lane: "gate", title: "Score realism", detail: "Gate 10: per-station RandomForest scores plausibility of every accepted reading.", tag: "Aquavolt" },
  { lane: "twin", title: "Estimate DO", detail: "predict.py converts pH + temperature into a dissolved-oxygen reading (tropical fallback).", tag: "Aqua Twin" },
  { lane: "twin", title: "Persist + broadcast", detail: "MongoDB stores the record; Socket.IO pushes sensor:update to every client.", tag: "Aqua Twin" },
  { lane: "twin", title: "Predict + advise", detail: "Station models, scenario what-ifs, Gemini advice and readiness scoring on live state.", tag: "Aqua Twin" },
];

const LANE_STYLE: Record<string, string> = {
  edge: "border-cyan-400/30 text-cyan-300",
  gate: "border-teal-400/30 text-teal-300",
  twin: "border-violet-400/30 text-violet-300",
};

export default function Pipeline() {
  return (
    <section id="pipeline" className="px-6 py-24">
      <SectionHeading
        kicker="How it works"
        title="One reading, seven hops"
        blurb="Every sample travels from the probe tip to the mobile twin — filtered, scored and stored before it is ever shown."
      />
      <div className="mx-auto mt-14 max-w-3xl">
        {STEPS.map((s, i) => (
          <Reveal key={s.title} delay={i}>
            <div className="relative flex gap-4 pb-8 last:pb-0">
              <div className="flex flex-col items-center">
                <div className={`flex h-10 w-10 items-center justify-center rounded-full glass ${LANE_STYLE[s.lane]}`}>
                  <span className="font-mono text-sm">{i + 1}</span>
                </div>
                {i < STEPS.length - 1 && (
                  <div className="mt-1 w-px flex-1 bg-gradient-to-b from-aqua/40 to-transparent" />
                )}
              </div>
              <div className="glass flex-1 rounded-2xl px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-ink">{s.title}</h3>
                  <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${LANE_STYLE[s.lane]}`}>
                    {s.tag}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-6 text-dim">{s.detail}</p>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
