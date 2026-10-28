import Link from "next/link";
import Logo from "./Logo";

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/#pipeline", label: "Pipeline" },
      { href: "/#modules", label: "Modules" },
      { href: "/#domain", label: "Domain" },
      { href: "/#technologies", label: "Technologies" },
    ],
  },
  {
    title: "Research",
    links: [
      { href: "/datasets", label: "Datasets" },
      { href: "/milestones", label: "Milestones" },
      { href: "/resources", label: "Resources" },
      { href: "/team", label: "Team" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-line px-6 pt-16 pb-10">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[2fr_1fr_1fr]">
        <div>
          <Link href="/" className="flex items-center gap-3">
            <Logo size={32} />
            <span className="text-lg font-bold tracking-tight">
              <span className="text-ink">Aqua</span>
              <span className="text-aqua">Twin</span>
            </span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-dim">
            A multi-module IoT and machine-learning framework for aquaculture
            digital-twin decision support.
          </p>
          <p className="mt-4 font-mono text-xs text-dim/70">
            ESP32 → validation → digital twin
          </p>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <p className="font-mono text-xs uppercase tracking-widest text-aqua">{c.title}</p>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-dim transition-colors hover:text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto mt-12 max-w-6xl border-t border-line pt-6 text-center">
        <p className="font-mono text-xs text-dim/70">
          © 2026 University Final Year Research Project. All Rights Reserved.
        </p>
      </div>
    </footer>
  );
}
