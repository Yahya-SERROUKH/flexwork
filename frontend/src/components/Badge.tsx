import type { ReactNode } from "react";

type Tone = "blue" | "solid" | "ink" | "peach" | "green" | "red" | "grey";

const TONES: Record<Tone, string> = {
  blue: "bg-mist text-brand",
  solid: "bg-brand text-white",
  ink: "bg-ink text-white",
  peach: "bg-peach text-ink",
  green: "bg-success-soft text-success",
  red: "bg-danger-soft text-danger-ink",
  grey: "bg-[#ebedf2] text-muted",
};

export default function Badge({ tone = "blue", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[13px] font-medium whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
