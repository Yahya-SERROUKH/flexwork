import type { CurrentUser } from "../features/auth/types";
import type { TalentProfile } from "../features/client/types";
import type { Mission } from "../features/missions/types";
import type { TalentMatch } from "../features/search/types";

export const client: CurrentUser = {
  id: "u1",
  first_name: "Salma",
  last_name: "Bennis",
  role: "client",
  display_name: "Café Tilila",
  zone: "Gauthier",
};

export const searchOptions = {
  skills: [
    { id: "s1", name: "Service en salle", category: "Restauration" },
    { id: "s2", name: "Traduction", category: "Langues" },
  ],
  zones: ["Anfa", "Gauthier"],
};

export function talentMatch(changes: Partial<TalentMatch> = {}): TalentMatch {
  return {
    id: "t1",
    first_name: "Yassine",
    last_name: "Amrani",
    profile_picture: null,
    status_label: "Étudiant",
    zone: "Maârif",
    hourly_rate: 75,
    reliability_score: 4.8,
    completed_missions: 5,
    is_verified: true,
    is_favorite: false,
    skills: ["Service en salle"],
    free_from: "09:00:00",
    free_until: "20:00:00",
    compatibility: 94,
    ...changes,
  };
}

export function talentProfile(changes: Partial<TalentProfile> = {}): TalentProfile {
  return {
    id: "t1",
    first_name: "Yassine",
    last_name: "Amrani",
    profile_picture: null,
    status_label: "Étudiant",
    bio: "Trois ans de service en café.",
    zone: "Maârif",
    hourly_rate: 75,
    is_paused: false,
    badges: ["email", "etudiant"],
    completed_missions: 5,
    is_favorite: false,
    reliability: { score: 4.8, client_rating: 96, punctuality: 100, honored: 90 },
    skills: [
      {
        id: "s1",
        name: "Service en salle",
        level: "expert",
        work_mode: "presentiel",
        hourly_rate: 75,
      },
      { id: "s2", name: "Traduction", level: "debutant", work_mode: "distance", hourly_rate: 100 },
    ],
    weekly_slots: [{ day_of_week: 0, start_time: "09:00:00", end_time: "20:00:00" }],
    reviews: [
      {
        author: "Boutique Nejma",
        rating: 5,
        comment: "Ponctuel.",
        created_at: "2026-01-10T12:00:00Z",
      },
    ],
    ...changes,
  };
}

export function mission(changes: Partial<Mission> = {}): Mission {
  return {
    id: "m1",
    title: "Service du soir",
    description: "Service en terrasse.",
    status: "attribuee",
    work_mode: "presentiel",
    location_or_link: "12, rue des Orangers",
    mission_date: "2030-01-15",
    start_time: "14:00:00",
    end_time: "19:00:00",
    hourly_rate: 80,
    estimated_amount: 400,
    is_flash: false,
    skills: ["Service en salle"],
    talent: {
      id: "t1",
      first_name: "Omar",
      last_name: "Tazi",
      profile_picture: null,
      reliability_score: 4.7,
    },
    check_in_at: null,
    check_out_at: null,
    check_in_opens_at: "2020-01-15T12:30:00Z",
    can_cancel: true,
    is_late_cancellation: false,
    can_report_absence: false,
    review: null,
    ...changes,
  };
}
