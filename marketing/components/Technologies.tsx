"use client";

import type { ComponentType } from "react";
import {
  SiArduino, SiEspressif, SiExpo, SiExpress, SiFramer, SiGooglegemini,
  SiJupyter, SiKeras, SiMongodb, SiMqtt, SiNextdotjs, SiNodedotjs, SiNumpy,
  SiPandas, SiPython, SiRailway, SiReact, SiRedis, SiScikitlearn,
  SiSocketdotio, SiTailwindcss, SiTensorflow, SiTypescript, SiUpstash, SiVercel,
} from "react-icons/si";
import { CloudUpload } from "lucide-react";
import Reveal, { SectionHeading } from "./Reveal";

type Icon = ComponentType<{ className?: string; style?: React.CSSProperties }>;
// color: brand hex, or undefined for monochrome marks (inherit theme ink)
interface Tech { name: string; icon: Icon; color?: string; desc: string }

const GROUPS: { title: string; items: Tech[] }[] = [
  {
    title: "Hardware & IoT",
    items: [
      { name: "ESP32", icon: SiEspressif, color: "#E7352C", desc: "Sensor node" },
      { name: "Arduino", icon: SiArduino, color: "#00979D", desc: "Firmware" },
      { name: "MQTT", icon: SiMqtt, color: "#9B6BD3", desc: "Telemetry transport" },
      { name: "ThingSpeak", icon: CloudUpload, color: "#22D3EE", desc: "IoT archive" },
    ],
  },
  {
    title: "Machine Learning",
    items: [
      { name: "Python", icon: SiPython, color: "#3776AB", desc: "Training + inference" },
      { name: "scikit-learn", icon: SiScikitlearn, color: "#F7931E", desc: "RF models" },
      { name: "TensorFlow", icon: SiTensorflow, color: "#FF6F00", desc: "LSTM runtime" },
      { name: "Keras", icon: SiKeras, color: "#D00000", desc: "Sequence models" },
      { name: "pandas", icon: SiPandas, desc: "Data pipelines" },
      { name: "NumPy", icon: SiNumpy, color: "#4DABCF", desc: "Numerics" },
      { name: "Jupyter", icon: SiJupyter, color: "#F37626", desc: "Experiments" },
    ],
  },
  {
    title: "Backend & Data",
    items: [
      { name: "Node.js", icon: SiNodedotjs, color: "#5FA04E", desc: "Gateway runtime" },
      { name: "Express", icon: SiExpress, desc: "API server" },
      { name: "TypeScript", icon: SiTypescript, color: "#3178C6", desc: "Typed backend" },
      { name: "MongoDB", icon: SiMongodb, color: "#47A248", desc: "Source of truth" },
      { name: "Socket.IO", icon: SiSocketdotio, desc: "Real-time push" },
      { name: "Upstash", icon: SiUpstash, color: "#00E9A3", desc: "Serverless queue" },
      { name: "Redis", icon: SiRedis, color: "#FF4438", desc: "Ingestion buffer" },
    ],
  },
  {
    title: "Apps & AI",
    items: [
      { name: "React Native", icon: SiReact, color: "#61DAFB", desc: "Mobile UI" },
      { name: "Expo", icon: SiExpo, desc: "Mobile twin app" },
      { name: "Next.js", icon: SiNextdotjs, desc: "Dashboard + site" },
      { name: "Tailwind CSS", icon: SiTailwindcss, color: "#06B6D4", desc: "Styling" },
      { name: "Framer Motion", icon: SiFramer, color: "#0099FF", desc: "Animation" },
      { name: "Gemini", icon: SiGooglegemini, color: "#8E75B2", desc: "AI advisor" },
    ],
  },
  {
    title: "Deployment",
    items: [
      { name: "Railway", icon: SiRailway, desc: "Backend hosting" },
      { name: "Vercel", icon: SiVercel, desc: "Web hosting" },
    ],
  },
];

export default function Technologies() {
  return (
    <section id="technologies" className="px-6 py-24">
      <SectionHeading
        kicker="Stack"
        title="Technologies Used"
        blurb="From bare-metal firmware to the mobile twin — the tools behind every layer of the ecosystem."
      />
      <div className="mx-auto mt-14 max-w-6xl space-y-8">
        {GROUPS.map((g, gi) => (
          <Reveal key={g.title} delay={gi}>
            <div className="grid gap-4 lg:grid-cols-[180px_1fr] lg:items-center">
              <p className="font-mono text-xs uppercase tracking-widest text-aqua">{g.title}</p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7">
                {g.items.map((t) => (
                  <div
                    key={t.name}
                    className="glass group flex flex-col items-center gap-2 rounded-2xl px-3 py-4 text-center transition-all hover:-translate-y-1 hover:border-aqua/40"
                  >
                    <t.icon
                      className="h-8 w-8 text-ink transition-transform group-hover:scale-110"
                      style={t.color ? { color: t.color } : undefined}
                    />
                    <span className="text-xs font-semibold text-ink">{t.name}</span>
                    <span className="font-mono text-[10px] leading-tight text-dim">{t.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
