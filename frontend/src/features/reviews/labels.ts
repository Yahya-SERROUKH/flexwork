import type { Punctuality } from "./types";

export const PUNCTUALITY_LABELS: Record<Punctuality, string> = {
  3: "À l’heure",
  2: "Léger retard",
  1: "En retard",
};

export const RATING_LABELS = ["", "Décevant", "Moyen", "Bien", "Très bien", "Excellent"];
