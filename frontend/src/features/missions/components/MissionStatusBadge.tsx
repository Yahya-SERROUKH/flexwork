import type { ComponentProps } from "react";
import Badge from "../../../components/Badge";
import type { MissionStatus } from "../types";

const STATUSES: Record<
  MissionStatus,
  { label: string; tone: ComponentProps<typeof Badge>["tone"] }
> = {
  ouverte: { label: "Flash ouvert", tone: "peach" },
  proposee: { label: "Proposée", tone: "peach" },
  attribuee: { label: "Acceptée", tone: "blue" },
  en_cours: { label: "En cours", tone: "solid" },
  terminee: { label: "Terminée", tone: "ink" },
  refusee: { label: "Refusée", tone: "grey" },
  annulee: { label: "Annulée", tone: "red" },
};

export default function MissionStatusBadge({ status }: { status: MissionStatus }) {
  const { label, tone } = STATUSES[status];
  return <Badge tone={tone}>{label}</Badge>;
}
