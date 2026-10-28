"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

export const NAV = [
  { href: "/#modules", label: "Modules" },
  { href: "/#domain", label: "Domain" },
  { href: "/#technologies", label: "Technologies" },
  { href: "/datasets", label: "Datasets" },
  { href: "/milestones", label: "Milestones" },
  { href: "/resources", label: "Resources" },
  { href: "/team", label: "Team" },
  { href: "/#contact", label: "Contact" },
];

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isActive = (href: string) => !href.includes("#") && pathname === href;

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6">
      <div className="glass mx-auto max-w-6xl rounded-2xl">
        <div className="flex items-center justify-between gap-4 px-5 py-3">
          <Link href="/" className="flex shrink-0 items-center gap-3" onClick={() => setOpen(false)}>
            <Logo size={30} />
            <span className="text-lg font-bold tracking-tight">
              <span className="text-ink">Aqua</span>
              <span className="text-aqua">Twin</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  isActive(n.href) ? "bg-aqua/15 text-aqua" : "text-dim hover:text-ink"
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={() => setOpen((o) => !o)}
              aria-label={open ? "Close menu" : "Open menu"}
              className="glass flex h-10 w-10 items-center justify-center rounded-xl lg:hidden"
            >
              {open ? <X className="h-4 w-4 text-aqua" /> : <Menu className="h-4 w-4 text-aqua" />}
            </button>
          </div>
        </div>

        {open && (
          <nav className="grid grid-cols-2 gap-1 border-t border-line px-3 py-3 lg:hidden">
            {NAV.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive(n.href) ? "bg-aqua/15 text-aqua" : "text-dim hover:text-ink"
                }`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
