import { request } from "../../api/client";
import type { Page } from "../../hooks/usePagedList";
import type { SearchCriteria, SearchOptions, TalentMatch } from "./types";

export function getSearchOptions(signal?: AbortSignal): Promise<SearchOptions> {
  return request("/matching/options", { signal });
}

export function searchTalents(
  criteria: SearchCriteria,
  offset: number,
  signal?: AbortSignal,
): Promise<Page<TalentMatch>> {
  return request("/matching/talents", {
    signal,
    query: {
      mission_date: criteria.date,
      start_time: criteria.start,
      end_time: criteria.end,
      skill_id: criteria.skillId,
      mode: criteria.mode,
      zone: criteria.zone,
      max_rate: criteria.maxRate,
      sort: criteria.sort,
      name: criteria.name,
      offset,
    },
  });
}
