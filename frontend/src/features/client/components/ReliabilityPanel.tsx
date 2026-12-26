import { formatScore } from "../../../utils/currency";
import type { Reliability } from "../types";

function Meter({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="grid gap-1.5">
      <span className="flex justify-between gap-3 text-[13px]">
        {label}
        <span className="text-muted">{value === null ? "Pas encore" : `${value} %`}</span>
      </span>
      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-line">
        <i className="block h-full rounded-full bg-brand" style={{ width: `${value ?? 0}%` }} />
      </div>
    </div>
  );
}

interface ReliabilityPanelProps {
  reliability: Reliability;
  completedMissions: number;
}

export default function ReliabilityPanel({
  reliability,
  completedMissions,
}: ReliabilityPanelProps) {
  return (
    <>
      <div>
        <p className="text-[44px] leading-none font-bold tracking-tight">
          {reliability.score === null ? "Nouveau" : formatScore(reliability.score)}
          {reliability.score !== null && (
            <small className="text-lg font-normal text-muted"> /5</small>
          )}
        </p>
        <p className="mt-1 text-muted">
          {completedMissions === 0
            ? "Aucune mission terminée pour le moment"
            : `Fiabilité sur ${completedMissions} mission${completedMissions > 1 ? "s" : ""}`}
        </p>
      </div>
      <Meter label="Note des clients (50 %)" value={reliability.client_rating} />
      <Meter label="Ponctualité (30 %)" value={reliability.punctuality} />
      <Meter label="Missions honorées (20 %)" value={reliability.honored} />
    </>
  );
}
