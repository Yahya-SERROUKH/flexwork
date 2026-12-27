import { request } from "../../api/client";
import type { Mission } from "../missions/types";
import type { ReviewDraft } from "./types";

export function publishReview(missionId: string, review: ReviewDraft): Promise<Mission> {
  return request(`/missions/${encodeURIComponent(missionId)}/review`, {
    method: "POST",
    body: review,
  });
}
