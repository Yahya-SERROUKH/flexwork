import type { WorkMode } from "../../types";
import type { MissionReview } from "../reviews/types";

export type MissionStatus =
  "ouverte" | "proposee" | "attribuee" | "en_cours" | "terminee" | "refusee" | "annulee";

export interface MissionTalent {
  id: string;
  first_name: string;
  last_name: string;
  profile_picture: string | null;
  reliability_score: number;
}

export interface Mission {
  id: string;
  title: string;
  description: string;
  status: MissionStatus;
  work_mode: WorkMode;
  location_or_link: string | null;
  mission_date: string;
  start_time: string;
  end_time: string;
  hourly_rate: number;
  estimated_amount: number;
  is_flash: boolean;
  skills: string[];
  /** null : besoin Flash encore sans talent. */
  talent: MissionTalent | null;
  check_in_at: string | null;
  check_out_at: string | null;
  check_in_opens_at: string;
  can_cancel: boolean;
  is_late_cancellation: boolean;
  can_report_absence: boolean;
  /** Avis déjà publié par le client. */
  review: MissionReview | null;
}

export interface MissionProposal {
  talent_id: string;
  skill_id: string;
  title: string;
  description: string;
  work_mode: WorkMode;
  location_or_link: string;
  mission_date: string;
  start_time: string;
  end_time: string;
}

export type ScanStep = "debut" | "fin";
