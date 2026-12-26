import type { Mission } from "./types";

/** Écran de pointage : QR code sur place, code PIN à distance. */
export function checkInUrl(mission: Mission): string {
  return `/client/reservations/${mission.id}/${mission.work_mode === "distance" ? "pin" : "scan"}`;
}

/** Prochaine étape utile pour le client, ou null s'il n'y a rien à faire. */
export function nextStep(mission: Mission): { url: string; label: string } | null {
  switch (mission.status) {
    case "attribuee":
      return { url: checkInUrl(mission), label: "Valider le début" };
    case "en_cours":
      return { url: checkInUrl(mission), label: "Valider la fin" };
    case "terminee":
      if (mission.review) return null;
      return { url: `/client/reservations/${mission.id}/avis`, label: "Donner mon avis" };
    default:
      return null;
  }
}
