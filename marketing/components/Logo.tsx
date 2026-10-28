/**
 * AquaTwin logo — a water droplet split into two mirrored halves
 * (the digital twin) joined by a sensor pulse line. Renders crisp
 * at any size; gradient adapts to light/dark themes via CSS vars.
 */
export default function Logo({
  size = 40,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="AquaTwin"
    >
      <defs>
        <linearGradient id="aquatwin-drop" x1="14" y1="8" x2="50" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--color-aqua)" />
          <stop offset="1" stopColor="var(--color-teal)" />
        </linearGradient>
        <linearGradient id="aquatwin-half" x1="32" y1="8" x2="32" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--color-ink)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--color-ink)" stopOpacity="0.05" />
        </linearGradient>
      </defs>

      {/* droplet — right half (solid) */}
      <path
        d="M32 6 C32 6 52 26 52 39 A20 20 0 0 1 32 59 Z"
        fill="url(#aquatwin-drop)"
      />
      {/* droplet — left half (twin ghost) */}
      <path
        d="M32 6 C32 6 12 26 12 39 A20 20 0 0 0 32 59 Z"
        fill="url(#aquatwin-drop)"
        fillOpacity="0.45"
      />
      {/* inner highlight — twin face */}
      <path
        d="M32 14 C32 14 18 28 18 39 A14 14 0 0 0 32 53 Z"
        fill="url(#aquatwin-half)"
      />
      {/* sensor pulse line through the droplet */}
      <path
        d="M16 38 H24 L27.5 31 L33.5 46 L37 38 H48"
        stroke="var(--color-abyss)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* orbiting dot — live telemetry */}
      <circle cx="49" cy="16" r="3.4" fill="var(--color-aqua)" />
      <circle cx="49" cy="16" r="5.6" fill="none" stroke="var(--color-aqua)" strokeOpacity="0.4" />
    </svg>
  );
}
