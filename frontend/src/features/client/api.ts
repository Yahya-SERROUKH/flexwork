import { request } from "../../api/client";
import type { TalentProfile } from "./types";

export function getTalent(talentId: string, signal?: AbortSignal): Promise<TalentProfile> {
  return request(`/talents/${encodeURIComponent(talentId)}`, { signal });
}

export function setFavorite(talentId: string, isFavorite: boolean): Promise<void> {
  return request(`/clients/me/favorites/${encodeURIComponent(talentId)}`, {
    method: isFavorite ? "PUT" : "DELETE",
  });
}
