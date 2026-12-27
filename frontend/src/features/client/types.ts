import type { TalentWorkMode } from "../../types";

export type SkillLevel = "debutant" | "intermediaire" | "expert";

export interface TalentSkill {
  id: string;
  name: string;
  level: SkillLevel;
  work_mode: TalentWorkMode;
  hourly_rate: number | null;
}

export interface WeeklySlot {
  /** 0 = lundi */
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface TalentReview {
  author: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface Reliability {
  score: number | null;
  /** Composantes en pourcentage, null sans historique. */
  client_rating: number | null;
  punctuality: number | null;
  honored: number | null;
}

export interface TalentProfile {
  id: string;
  first_name: string;
  last_name: string;
  profile_picture: string | null;
  status_label: string;
  bio: string | null;
  zone: string | null;
  hourly_rate: number | null;
  is_paused: boolean;
  badges: string[];
  completed_missions: number;
  is_favorite: boolean;
  reliability: Reliability;
  skills: TalentSkill[];
  weekly_slots: WeeklySlot[];
  reviews: TalentReview[];
}
