import type { TalentWorkMode } from "../../types";
import type { SkillLevel } from "./types";

export const LEVEL_LABELS: Record<SkillLevel, string> = {
  debutant: "Débutant",
  intermediaire: "Intermédiaire",
  expert: "Expert",
};

const BADGE_LABELS: Record<string, string> = {
  email: "E-mail vérifié",
  telephone: "Téléphone vérifié",
  etudiant: "Étudiant vérifié",
};

export function badgeLabel(badge: string): string {
  return BADGE_LABELS[badge] ?? `${badge} vérifié`;
}

export function workModesLabel(modes: TalentWorkMode[]): string {
  const onsite = modes.some((mode) => mode !== "distance");
  const remote = modes.some((mode) => mode !== "presentiel");
  if (onsite && remote) return "Sur place et à distance";
  return remote ? "À distance" : "Sur place";
}
