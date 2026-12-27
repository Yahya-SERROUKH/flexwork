import { request } from "../../api/client";

export interface TalentSettings {
  bio: string | null;
  zone: string | null;
  hourly_rate: number | null;
  weekly_hour_limit: number;
  flash_active: boolean;
  is_paused: boolean;
  pause_start_date: string | null;
  pause_end_date: string | null;
}

export interface TalentSlot {
  id: string;
  name: string;
  category: string;
  zone: string | null;
  hourlyRate: number | null;
  day: number;
  start: string;
  end: string;
}

export interface TalentSkillEntry { id:string; name:string; category:string; level:string; work_mode:string; hourly_rate:number|null; description:string|null }
export interface SkillOption { id:string; name:string; category:string }

export interface TalentMission {
  id: string;
  title: string;
  description: string;
  status: string;
  mission_date: string;
  start_time: string;
  end_time: string;
  hourly_rate: number;
  estimated_amount: number;
  is_flash: boolean;
  work_mode: string;
  client_name: string;
  skills: string[];
  application_status?: string | null;
  qr_token?: string | null;
  pin_code_in?: string | null;
  pin_code_out?: string | null;
  has_review?: boolean;
}

export const getTalentSettings = (signal?: AbortSignal) => request<TalentSettings>("/talents/me", { signal });
export const saveTalentSettings = (settings: TalentSettings) => request<TalentSettings>("/talents/me", { method: "PUT", body: settings });
export const listTalentSkills = (signal?:AbortSignal) => request<TalentSkillEntry[]>("/talents/me/skills", {signal});
export const listSkillCatalog = (signal?:AbortSignal) => request<SkillOption[]>("/talents/skills", {signal});
export const saveTalentSkill = (id:string, body:{level:string;work_mode:string;hourly_rate:number|null}) => request(`/talents/me/skills/${encodeURIComponent(id)}`, {method:"PUT",body});
export const removeTalentSkill = (id:string) => request<void>(`/talents/me/skills/${encodeURIComponent(id)}`, {method:"DELETE"});
export const listOwnSlots = (signal?: AbortSignal) => request<TalentSlot[]>("/talents/me/availability", { signal });
export const createOwnSlot = (slot: { day_of_week: number; category: string; hourly_rate: number; start_time: string; end_time: string }) => request<TalentSlot>("/talents/me/availability", { method: "POST", body: slot });
export const removeOwnSlot = (id: string) => request<void>(`/talents/me/availability/${encodeURIComponent(id)}`, { method: "DELETE" });
export const listTalentMissions = (signal?: AbortSignal) => request<TalentMission[]>("/missions/talent", { signal });
export const listOpenTalentMissions = (signal?: AbortSignal) => request<TalentMission[]>("/missions/talent/open", { signal });
export const applyToMission = (id: string, recommendation_message: string | null) => request<{mission_id:string;status:string}>(`/missions/${encodeURIComponent(id)}/applications`, { method: "POST", body: { recommendation_message } });
export const respondToProposal = (id: string, accepted: boolean) => request<{ id: string; status: string }>(`/missions/${encodeURIComponent(id)}/response?accepted=${accepted}`, { method: "POST" });
export const reviewClient = (id:string, rating:number, comment:string) => request(`/missions/${encodeURIComponent(id)}/talent-review`,{method:"POST",body:{rating,comment}});
