import type { ComponentProps } from "react";

type Tone = "white" | "cream";

const TONES: Record<Tone, string> = {
  white: "border-line bg-white",
  cream: "border-cream bg-cream",
};

export default function Card({
  tone = "white",
  className = "",
  ...props
}: ComponentProps<"section"> & { tone?: Tone }) {
  return (
    <section
      className={`rounded-2xl border p-[18px] sm:p-6 ${TONES[tone]} ${className}`}
      {...props}
    />
  );
}
