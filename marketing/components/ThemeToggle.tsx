"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const [light, setLight] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("aquatwin-theme");
    const isLight = stored === "light";
    setLight(isLight);
    document.documentElement.classList.toggle("light", isLight);
  }, []);

  const toggle = () => {
    const next = !light;
    setLight(next);
    document.documentElement.classList.toggle("light", next);
    localStorage.setItem("aquatwin-theme", next ? "light" : "dark");
  };

  return (
    <button
      onClick={toggle}
      aria-label={light ? "Switch to dark theme" : "Switch to light theme"}
      className="glass flex h-10 w-10 items-center justify-center rounded-xl transition-transform hover:scale-105"
    >
      {light ? (
        <Moon className="h-4 w-4 text-aqua" />
      ) : (
        <Sun className="h-4 w-4 text-aqua" />
      )}
    </button>
  );
}
