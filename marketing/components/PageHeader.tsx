import Link from "next/link";
import { ChevronRight } from "lucide-react";
import Reveal from "./Reveal";

export default function PageHeader({
  kicker,
  title,
  blurb,
}: {
  kicker: string;
  title: string;
  blurb: string;
}) {
  return (
    <section className="relative overflow-hidden px-6 pt-36 pb-16 grid-bg">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_50%_0%,rgba(34,211,238,0.14),transparent)]" />
      <Reveal className="relative mx-auto max-w-3xl text-center">
        <nav className="flex items-center justify-center gap-1.5 font-mono text-xs text-dim">
          <Link href="/" className="transition-colors hover:text-aqua">Home</Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-aqua">{title}</span>
        </nav>
        <p className="mt-6 font-mono text-xs tracking-[0.3em] uppercase text-aqua">{kicker}</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-dim">{blurb}</p>
      </Reveal>
    </section>
  );
}
