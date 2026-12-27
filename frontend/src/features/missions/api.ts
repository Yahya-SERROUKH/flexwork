import { request } from "../../api/client";
import type { Page } from "../../hooks/usePagedList";
import type { Mission, MissionProposal, MissionStatus, ScanStep } from "./types";

function missionPath(missionId: string): string {
  return `/missions/${encodeURIComponent(missionId)}`;
}

interface MissionFilters {
  statuses: readonly MissionStatus[];
  /** false : missions qui attendent encore l'avis du client. */
  reviewed?: boolean;
  /** « recentes » par défaut. */
  order?: "recentes" | "prochaines";
  offset?: number;
}

export function listMissions(
  { statuses, reviewed, order, offset }: MissionFilters,
  signal?: AbortSignal,
): Promise<Page<Mission>> {
  const query = { status: statuses, reviewed: reviewed?.toString(), order, offset };
  return request("/missions", { query, signal });
}

export function getMission(missionId: string, signal?: AbortSignal): Promise<Mission> {
  return request(missionPath(missionId), { signal });
}

export function proposeMission(proposal: MissionProposal): Promise<Mission> {
  return request("/missions", { method: "POST", body: proposal });
}

export function cancelMission(missionId: string): Promise<Mission> {
  return request(`${missionPath(missionId)}/cancel`, { method: "POST" });
}

export function reportAbsence(missionId: string): Promise<Mission> {
  return request(`${missionPath(missionId)}/absence`, { method: "POST" });
}

export function scanMission(missionId: string, code: string, step: ScanStep): Promise<Mission> {
  return request(`/checkin/${encodeURIComponent(missionId)}/scan`, {
    method: "POST",
    body: { code, step },
  });
}
export function scanMissionPin(missionId:string, code:string, step:ScanStep):Promise<Mission> {
  return request(`/checkin/${encodeURIComponent(missionId)}/pin`, {method:"POST",body:{code,step}});
}

export interface MissionApplication {
  talent_id: string; first_name: string; last_name: string; zone: string | null;
  reliability_score: number; message: string | null; status: string; applied_at: string;
}
export function listApplications(missionId: string, signal?: AbortSignal): Promise<MissionApplication[]> {
  return request(`${missionPath(missionId)}/applications`, { signal });
}
export function selectApplicant(missionId: string, talentId: string) {
  return request(`${missionPath(missionId)}/applications/${encodeURIComponent(talentId)}/select`, { method: "POST" });
}
