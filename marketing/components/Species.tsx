import Image from "next/image";
import { Fish } from "lucide-react";
import Reveal, { SectionHeading } from "./Reveal";
import { SPECIES } from "@/data/species";

export default function Species() {
  return (
    <section id="species" className="px-6 py-24 bg-deep/60">
      <SectionHeading
        kicker="Species-aware"
        title="Three trained station species"
        blurb="Each station runs dedicated RF + LSTM forecasters and a per-station realism classifier — trained on its own pond data."
      />
      <div className="mx-auto mt-14 grid max-w-4xl gap-5 sm:grid-cols-3">
        {SPECIES.map((s, i) => (
          <Reveal key={s.key} delay={i}>
            <div className="glass h-full rounded-2xl p-5 transition-colors hover:border-aqua/40">
              <div className="relative mx-auto flex h-28 w-28 items-center justify-center rounded-2xl bg-panel/60">
                {s.image ? (
                  <Image
                    src={s.image}
                    alt={s.name}
                    fill
                    sizes="112px"
                    className="object-contain p-2 drop-shadow-[0_0_16px_rgba(34,211,238,0.25)]"
                  />
                ) : (
                  <Fish className="h-14 w-14 text-aqua/70" />
                )}
              </div>
              <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-widest text-aqua">
                {s.station}
              </p>
              <h3 className="mt-1 text-center text-sm font-semibold text-ink">
                {s.name}
              </h3>
              <p className="text-center font-mono text-[10px] italic text-dim">
                {s.scientific}
              </p>
              <dl className="mt-3 space-y-1 font-mono text-[11px] text-dim">
                <div className="flex justify-between"><dt>pH</dt><dd className="text-aqua">{s.ph}</dd></div>
                <div className="flex justify-between"><dt>Temp</dt><dd className="text-aqua">{s.temp}</dd></div>
                <div className="flex justify-between"><dt>DO</dt><dd className="text-aqua">{s.oxygen}</dd></div>
                <div className="flex justify-between"><dt>NH₃</dt><dd className="text-aqua">{s.ammonia}</dd></div>
              </dl>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
