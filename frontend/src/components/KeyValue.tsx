import type { ReactNode } from "react";

/** Ligne « libellé / valeur » d'une liste de description (dl). */
export default function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3.5 border-t border-ink/10 py-[11px] first:border-t-0">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-bold">{children}</dd>
    </div>
  );
}
