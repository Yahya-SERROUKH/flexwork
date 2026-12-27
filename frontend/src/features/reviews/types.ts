/** 1 = en retard, 2 = léger retard, 3 = à l'heure. */
export type Punctuality = 1 | 2 | 3;

export interface MissionReview {
  rating: number;
  punctuality: Punctuality | null;
  comment: string | null;
  created_at: string;
}

export interface ReviewDraft {
  rating: number;
  punctuality: Punctuality;
  comment: string;
}
