import { request } from "../../api/client";
import type { TalentProfile } from "./types";
import type { WorkMode } from "../../types";

export function listFavorites(signal?: AbortSignal): Promise<{ items: TalentProfile[] }> {
  return request("/clients/me/favorites", { signal });
}

export function getTalent(talentId: string, signal?: AbortSignal): Promise<TalentProfile> {
  return request(`/talents/${encodeURIComponent(talentId)}`, { signal });
}

export function setFavorite(talentId: string, isFavorite: boolean): Promise<void> {
  return request(`/clients/me/favorites/${encodeURIComponent(talentId)}`, {
    method: isFavorite ? "PUT" : "DELETE",
  });
}

export interface OpenMissionPayload {
  skill_id: string; title: string; description: string; work_mode: WorkMode;
  location_or_link: string; mission_date: string; start_time: string;
  end_time: string; hourly_rate: number; is_flash: boolean;
}

export function publishOpenMission(payload: OpenMissionPayload): Promise<{ id: string; status: string; estimated_amount: number; notified: number }> {
  return request("/missions/open", { method: "POST", body: payload });
}
