"use client";

import { useState } from "react";
import Reveal, { SectionHeading } from "./Reveal";
import { MapPin, Mail, Send } from "lucide-react";

export default function Contact() {
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    setTimeout(() => setSent(false), 4000);
  };

  return (
    <section id="contact" className="px-6 py-24">
      <SectionHeading
        kicker="Contact"
        title="Get In Touch"
        blurb="For research collaboration, inquiries, or demonstrations of the AquaTwin ecosystem."
      />
      <div className="mx-auto mt-14 grid max-w-5xl gap-8 lg:grid-cols-2">
        {/* contact info */}
        <Reveal>
          <div className="glass h-full rounded-2xl p-8">
            <div className="flex items-start gap-3">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-aqua" />
              <div>
                <p className="text-sm font-semibold text-ink">Research Location</p>
                <p className="mt-1 text-sm leading-6 text-dim">
                  Faculty of Computing,
                  <br />
                  Department of Information Technology
                  <br />
                  Sri Lanka
                </p>
              </div>
            </div>
            <div className="mt-6 flex items-start gap-3">
              <Mail className="mt-1 h-5 w-5 shrink-0 text-aqua" />
              <div>
                <p className="text-sm font-semibold text-ink">Email</p>
                <p className="mt-1 text-sm text-dim">
                  Reach the team via the research coordinator for collaboration,
                  dataset access, or live demonstration requests.
                </p>
              </div>
            </div>
            <div className="mt-8 rounded-xl border border-line p-4">
              <p className="font-mono text-xs text-aqua">AquaTwin</p>
              <p className="mt-1 text-sm text-dim">
                A Multi-Module IoT + ML Framework for Aquaculture Digital-Twin
                Decision Support
              </p>
            </div>
          </div>
        </Reveal>

        {/* contact form */}
        <Reveal delay={1}>
          <form onSubmit={handleSubmit} className="glass h-full rounded-2xl p-8">
            <div className="space-y-4">
              <div>
                <label className="font-mono text-xs uppercase tracking-wider text-dim">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  className="mt-1.5 w-full rounded-xl border border-line bg-panel/40 px-4 py-2.5 text-sm text-ink outline-none transition-colors focus:border-aqua/50"
                  placeholder="Your name"
                />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-wider text-dim">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  className="mt-1.5 w-full rounded-xl border border-line bg-panel/40 px-4 py-2.5 text-sm text-ink outline-none transition-colors focus:border-aqua/50"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-wider text-dim">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  className="mt-1.5 w-full rounded-xl border border-line bg-panel/40 px-4 py-2.5 text-sm text-ink outline-none transition-colors focus:border-aqua/50"
                  placeholder="Research collaboration"
                />
              </div>
              <div>
                <label className="font-mono text-xs uppercase tracking-wider text-dim">
                  Message
                </label>
                <textarea
                  required
                  rows={4}
                  className="mt-1.5 w-full resize-none rounded-xl border border-line bg-panel/40 px-4 py-2.5 text-sm text-ink outline-none transition-colors focus:border-aqua/50"
                  placeholder="Your message..."
                />
              </div>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-aqua px-5 py-3 text-sm font-semibold text-abyss transition-transform hover:scale-[1.02]"
              >
                {sent ? "Message Sent ✓" : "Send Message"}
                {!sent && <Send className="h-4 w-4" />}
              </button>
            </div>
          </form>
        </Reveal>
      </div>
    </section>
  );
}
