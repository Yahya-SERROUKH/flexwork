import type { WorkMode } from "../../types";

export interface SkillOption {
  id: string;
  name: string;
  category: string;
}

export interface SearchOptions {
  skills: SkillOption[];
  zones: string[];
}

/** Créneau recherché : date AAAA-MM-JJ, heures HH:MM. */
export interface Slot {
  date: string;
  start: string;
  end: string;
}

export type SortOrder = "compatibilite" | "tarif";

export interface SearchCriteria extends Slot {
  skillId: string;
  mode: WorkMode | "";
  zone: string;
  maxRate: string;
  sort: SortOrder;
  name: string;
}

export interface TalentMatch {
  id: string;
  first_name: string;
  last_name: string;
  profile_picture: string | null;
  status_label: string;
  zone: string | null;
  hourly_rate: number;
  reliability_score: number;
  completed_missions: number;
  is_verified: boolean;
  is_favorite: boolean;
  skills: string[];
  free_from: string;
  free_until: string;
  compatibility: number;
}
