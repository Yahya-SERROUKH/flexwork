import type { ReactNode } from "react";

/** Anneau rempli selon la compatibilité (0 à 100), autour de l'avatar. */
export default function CompatibilityRing({
  value,
  children,
}: {
  value: number;
  children: ReactNode;
}) {
  return (
    <div className="relative grid size-[76px] shrink-0 place-items-center">
      <svg
        aria-hidden="true"
        viewBox="0 0 76 76"
        fill="none"
        strokeWidth="4"
        className="absolute inset-0 -rotate-90"
      >
        <circle cx="38" cy="38" r="35" className="stroke-mist" />
        <circle
          cx="38"
          cy="38"
          r="35"
          pathLength="100"
          strokeDasharray={`${value} 100`}
          className="stroke-coral"
        />
      </svg>
      {children}
    </div>
  );
}
