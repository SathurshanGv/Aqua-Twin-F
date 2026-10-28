"use client";

import { motion } from "framer-motion";
import Logo from "./Logo";
import {
  Activity, ArrowRight, CheckCircle2, Droplets,
  Smartphone, Thermometer, Waves, Zap,
} from "lucide-react";

const CHIPS = [
  "✓ 98.4% Realism Acc",
  "✓ 0.92 Forecast R²",
  "✓ 0.98 Scenario R²",
  "✓ 10 Validation Gates",
  "✓ 99k+ Training Rows",
];
const SPECIES_LINE = "Murrel · Catla · Mud Crab";

const GAUGES = [
  { icon: Droplets, label: "pH", value: "8.0", pct: 78, color: "bg-cyan-400" },
  { icon: Thermometer, label: "Temp", value: "29.5°C", pct: 84, color: "bg-amber-400" },
  { icon: Waves, label: "DO", value: "6.2 mg/L", pct: 66, color: "bg-teal-400" },
];

export default function Hero() {
  return (
    <section className="relative overflow-hidden px-6 pt-32 pb-24 grid-bg">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_60%_at_70%_20%,rgba(34,211,238,0.16),transparent)]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2">

        {/* ── left: copy ── */}
        <div className="text-center lg:text-left">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5"
          >
            <Zap className="h-3.5 w-3.5 text-aqua" />
            <span className="font-mono text-xs tracking-widest text-aqua uppercase">
              Aquaculture digital-twin framework
            </span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.12 }}
            className="mt-6 text-5xl font-bold tracking-tight sm:text-7xl"
          >
            <span className="text-ink">Aqua</span>
            <span className="text-aqua">Twin</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.24 }}
            className="mx-auto mt-6 max-w-xl text-lg leading-8 text-dim lg:mx-0"
          >
            An ESP32 sensor edge, a machine-learning validation gateway, and a
            mobile twin that predicts, simulates and advises — trained for three
            species
            <span className="block mt-2 font-mono text-sm tracking-wider text-aqua">
              {SPECIES_LINE}
            </span>
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.3 }}
            className="glass mx-auto mt-5 max-w-xl rounded-2xl px-5 py-4 text-left lg:mx-0"
          >
            <p className="font-mono text-[10px] uppercase tracking-widest text-aqua">
              Research Objective
            </p>
            <p className="mt-1 text-sm leading-6 text-dim">
              To develop an integrated aquaculture digital-twin framework that
              validates sensor integrity, estimates dissolved oxygen virtually,
              forecasts pond chemistry per station, and delivers species-aware
              what-if guidance to small-scale farmers — reducing uncertainty and
              promoting responsible, data-driven pond management.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.36 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
          >
            <a
              href="#pipeline"
              className="inline-flex items-center gap-2 rounded-full bg-aqua px-6 py-3 text-sm font-semibold text-abyss transition-transform hover:scale-105"
            >
              See the pipeline <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href="#subsystems"
              className="glass inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-ink transition-colors hover:border-aqua/40"
            >
              <Smartphone className="h-4 w-4 text-aqua" /> Explore subsystems
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 26 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.48 }}
            className="mt-10 flex flex-wrap items-center justify-center gap-2 lg:justify-start"
          >
            {CHIPS.map((c) => (
              <span key={c} className="rounded-full glass px-4 py-1.5 text-xs text-aqua">
                {c}
              </span>
            ))}
          </motion.div>
        </div>

        {/* ── right: live telemetry mock ── */}
        <motion.div
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="relative mx-auto w-full max-w-md"
        >
          {/* main telemetry card */}
          <div className="glass rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Logo size={34} />
                <div>
                  <p className="text-sm font-semibold text-ink">Pond 1 · Murrel</p>
                  <p className="font-mono text-[10px] text-dim">station1 · murrel model</p>
                </div>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-teal-400/15 px-3 py-1 text-xs font-medium text-teal-300">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-70" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-400" />
                </span>
                LIVE
              </span>
            </div>

            <div className="mt-6 space-y-4">
              {GAUGES.map((g, i) => (
                <div key={g.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-dim">
                      <g.icon className="h-3.5 w-3.5" /> {g.label}
                    </span>
                    <span className="font-mono font-semibold text-ink">{g.value}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line/40">
                    <motion.div
                      className={`h-full rounded-full ${g.color}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${g.pct}%` }}
                      transition={{ duration: 1.1, delay: 0.8 + i * 0.18, ease: "easeOut" }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between rounded-xl border border-line px-4 py-3">
              <span className="flex items-center gap-2 text-xs text-dim">
                <Activity className="h-4 w-4 text-aqua" /> Gate 10 · realism score
              </span>
              <span className="font-mono text-sm font-bold text-teal-300">0.92</span>
            </div>
          </div>

          {/* floating verdict chip */}
          <motion.div
            animate={{ y: [0, -10, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="glass absolute -left-6 -bottom-6 hidden items-center gap-2 rounded-2xl px-4 py-3 sm:flex"
          >
            <CheckCircle2 className="h-5 w-5 text-teal-400" />
            <div>
              <p className="text-xs font-semibold text-ink">Verdict: ACCEPT</p>
              <p className="font-mono text-[10px] text-dim">validated · synced to twin</p>
            </div>
          </motion.div>

          {/* floating DO chip */}
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut", delay: 1 }}
            className="glass absolute -right-4 -top-6 hidden items-center gap-2 rounded-2xl px-4 py-3 sm:flex"
          >
            <Waves className="h-5 w-5 text-aqua" />
            <div>
              <p className="text-xs font-semibold text-ink">Virtual DO · 6.2 mg/L</p>
              <p className="font-mono text-[10px] text-dim">ML estimate · tropical calib.</p>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
