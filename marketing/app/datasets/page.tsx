import type { Metadata } from "next";
import { ArrowRight, Database, Target, Link2 } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Reveal, { SectionHeading } from "@/components/Reveal";
import { DATASETS, DATA_FLOW } from "@/data/datasets";

export const metadata: Metadata = {
  title: "Datasets & Sources — AquaTwin",
  description: "The real datasets behind AquaTwin's validation, forecasting and virtual-sensor models.",
};

const STATS = [
  { value: "99k+", label: "Training readings" },
  { value: "51,841", label: "Live archive readings" },
  { value: "5", label: "Data sources" },
  { value: "3", label: "Trained species" },
];

export default function DatasetsPage() {
  return (
    <>
      <PageHeader
        kicker="Data foundation"
        title="Datasets & Sources"
        blurb="Each module is trained on a different but complementary source — real pond telemetry, crustacean observations, a physiology reference, a live sensor archive and RAS production logs."
      />

      {/* stat strip */}
      <section className="px-6">
        <Reveal className="mx-auto grid max-w-6xl grid-cols-2 gap-4 md:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="glass rounded-2xl px-5 py-6 text-center">
              <p className="text-3xl font-bold text-aqua">{s.value}</p>
              <p className="mt-1 font-mono text-xs uppercase tracking-wider text-dim">{s.label}</p>
            </div>
          ))}
        </Reveal>
      </section>

      {/* dataset modules */}
      <section className="px-6 py-20">
        <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-2">
          {DATASETS.map((d, i) => (
            <Reveal
              key={d.no}
              delay={i % 2}
              className={i === DATASETS.length - 1 && DATASETS.length % 2 ? "lg:col-span-2" : ""}
            >
              <article className="glass flex h-full flex-col rounded-3xl p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs uppercase tracking-widest text-aqua">Module {d.no}</p>
                    <h2 className="mt-2 text-xl font-semibold text-ink">{d.name}</h2>
                  </div>
                  <div className="shrink-0 rounded-xl bg-aqua/10 px-3 py-2 text-right">
                    <p className="font-mono text-sm font-bold text-aqua">{d.records}</p>
                    <p className="font-mono text-[10px] text-dim">records</p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-7 text-dim">{d.description}</p>
                <dl className="mt-5 space-y-3 text-sm">
                  <div className="flex gap-3">
                    <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-aqua" />
                    <div><dt className="inline font-semibold text-ink">Data sources: </dt><dd className="inline text-dim">{d.sources}</dd></div>
                  </div>
                  <div className="flex gap-3">
                    <Target className="mt-0.5 h-4 w-4 shrink-0 text-aqua" />
                    <div><dt className="inline font-semibold text-ink">Purpose: </dt><dd className="inline text-dim">{d.purpose}</dd></div>
                  </div>
                </dl>
                <div className="mt-auto flex flex-wrap gap-2 pt-6">
                  {d.bullets.map((b) => (
                    <span key={b} className="rounded-full border border-line px-3 py-1 font-mono text-[11px] text-dim">{b}</span>
                  ))}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* overview table */}
      <section className="px-6 py-20 bg-deep/60">
        <SectionHeading kicker="Summary" title="Dataset Overview" />
        <Reveal className="mx-auto mt-12 max-w-6xl">
          <div className="glass overflow-x-auto rounded-2xl">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line font-mono text-xs uppercase tracking-wider text-aqua">
                  <th className="px-5 py-4">#</th>
                  <th className="px-5 py-4">Dataset</th>
                  <th className="px-5 py-4">Source</th>
                  <th className="px-5 py-4 text-right">Records</th>
                  <th className="px-5 py-4">Purpose</th>
                </tr>
              </thead>
              <tbody>
                {DATASETS.map((d) => (
                  <tr key={d.no} className="border-b border-line/50 align-top last:border-0">
                    <td className="px-5 py-4 font-mono text-xs text-aqua">{d.no}</td>
                    <td className="px-5 py-4 font-semibold text-ink">{d.name}</td>
                    <td className="px-5 py-4 text-dim">{d.sources}</td>
                    <td className="px-5 py-4 text-right font-mono text-xs text-aqua">{d.records}</td>
                    <td className="px-5 py-4 text-dim">{d.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-center font-mono text-[11px] text-dim/70">
            Table 1: Research datasets and their application within the AquaTwin framework.
          </p>
        </Reveal>
      </section>

      {/* data flow */}
      <section className="px-6 py-20">
        <SectionHeading kicker="Integration" title="How Data Supports the System" />
        <div className="mx-auto mt-12 max-w-4xl space-y-3">
          {DATA_FLOW.map((f, i) => (
            <Reveal key={f.from} delay={i}>
              <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
                <div className="glass flex items-center gap-3 rounded-xl px-4 py-3">
                  <Database className="h-4 w-4 shrink-0 text-aqua" />
                  <span className="text-sm text-ink">{f.from}</span>
                </div>
                <ArrowRight className="mx-auto h-4 w-4 rotate-90 text-aqua sm:rotate-0" />
                <div className="rounded-xl border border-aqua/30 bg-aqua/10 px-4 py-3 text-sm font-medium text-aqua">
                  {f.to}
                </div>
              </div>
            </Reveal>
          ))}
          <Reveal delay={DATA_FLOW.length}>
            <div className="glass mt-6 rounded-2xl px-6 py-5 text-center">
              <p className="font-mono text-xs uppercase tracking-widest text-dim">All module outputs</p>
              <p className="mt-1 text-lg font-semibold text-ink">
                → AquaTwin <span className="text-aqua">Decision Support</span>
              </p>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
