import { isIsoDate, isoDateFromToday, isTime } from "../../utils/date";
import type { SearchCriteria, Slot } from "./types";

const DEFAULT_START = "10:00";
const DEFAULT_END = "14:00";

/** Noms des paramètres dans l'adresse : une recherche peut être partagée ou retrouvée. */
const PARAMS: Record<keyof SearchCriteria, string> = {
  date: "date",
  start: "de",
  end: "a",
  skillId: "competence",
  mode: "mode",
  zone: "quartier",
  maxRate: "max",
  sort: "tri",
  name: "nom",
};

/** Créneau présent dans l'adresse, ou null s'il est absent ou invalide. */
export function readSlot(params: URLSearchParams): Slot | null {
  const date = params.get(PARAMS.date);
  const start = params.get(PARAMS.start);
  const end = params.get(PARAMS.end);
  if (!isIsoDate(date) || !isTime(start) || !isTime(end) || start >= end) return null;
  return { date, start, end };
}

export function readCriteria(params: URLSearchParams): SearchCriteria {
  const slot = readSlot(params) ?? {
    date: isoDateFromToday(1),
    start: DEFAULT_START,
    end: DEFAULT_END,
  };
  const mode = params.get(PARAMS.mode);
  return {
    ...slot,
    skillId: params.get(PARAMS.skillId) ?? "",
    mode: mode === "presentiel" || mode === "distance" ? mode : "",
    zone: params.get(PARAMS.zone) ?? "",
    maxRate: params.get(PARAMS.maxRate) ?? "",
    sort: params.get(PARAMS.sort) === "tarif" ? "tarif" : "compatibilite",
    name: params.get(PARAMS.name) ?? "",
  };
}

export function writeCriteria(criteria: Partial<SearchCriteria>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [field, value] of Object.entries(criteria)) {
    if (value) params.set(PARAMS[field as keyof SearchCriteria], value);
  }
  return params;
}
