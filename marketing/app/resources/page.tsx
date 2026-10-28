import type { Metadata } from "next";
import { Download, FileText, Lock, Presentation } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import Reveal from "@/components/Reveal";
import { DOCUMENTS, PRESENTATIONS, type FileKind, type Resource } from "@/data/academic";

export const metadata: Metadata = {
  title: "Academic Resources — AquaTwin",
  description: "AquaTwin project documents, individual reports and presentation materials.",
};

const KIND_STYLE: Record<FileKind, string> = {
  PDF: "text-rose-300 bg-rose-400/15",
  DOCX: "text-sky-300 bg-sky-400/15",
  PPTX: "text-amber-300 bg-amber-400/15",
};

function ResourceRow({ r }: { r: Resource }) {
  const ready = Boolean(r.href);
  return (
    <li className="flex items-center gap-4 rounded-xl border border-line px-4 py-3.5 transition-colors hover:border-aqua/30">
      <span className={`w-14 shrink-0 rounded-md py-1 text-center font-mono text-[10px] font-bold ${KIND_STYLE[r.kind]}`}>
        {r.kind}
      </span>
      <span className={`flex-1 text-sm ${ready ? "text-ink" : "text-dim"}`}>{r.name}</span>
      {ready ? (
        <a
          href={r.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-aqua/10 px-3 py-1.5 text-xs font-medium text-aqua transition-colors hover:bg-aqua/20"
        >
          <Download className="h-3.5 w-3.5" /> Open
        </a>
      ) : (
        <span className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs text-dim/70">
          <Lock className="h-3.5 w-3.5" /> Pending
        </span>
      )}
    </li>
  );
}

function ResourceCard({ title, icon: Icon, items, delay }: { title: string; icon: typeof FileText; items: Resource[]; delay: number }) {
  const ready = items.filter((i) => i.href).length;
  return (
    <Reveal delay={delay}>
      <div className="glass h-full rounded-3xl p-7">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-3 text-lg font-semibold text-ink">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-aqua/10">
              <Icon className="h-5 w-5 text-aqua" />
            </span>
            {title}
          </h2>
          <span className="font-mono text-xs text-dim">{ready}/{items.length} available</span>
        </div>
        <ul className="mt-6 space-y-2.5">
          {items.map((r) => <ResourceRow key={r.name} r={r} />)}
        </ul>
      </div>
    </Reveal>
  );
}

export default function ResourcesPage() {
  return (
    <>
      <PageHeader
        kicker="Deliverables"
        title="Academic Resources"
        blurb="Official project documentation, individual reports and presentation materials."
      />
      <section className="px-6 pb-24">
        <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[3fr_2fr]">
          <ResourceCard title="Project Documents" icon={FileText} items={DOCUMENTS} delay={0} />
          <ResourceCard title="Presentations" icon={Presentation} items={PRESENTATIONS} delay={1} />
        </div>
      </section>
    </>
  );
}
