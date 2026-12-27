import { request } from "../../api/client";

export interface AdminOverview { total_users:number; talents:number; clients:number; missions_total:number; missions_completed:number; cancellation_rate:number; acceptance_rate:number; weeks:{week:string;count:number}[]; top_skills:{name:string;count:number}[]; badge_queue:number; report_queue:number }
export interface AdminBadge { id:string; user_id:string; name:string; role:string; email:string; type:string; proof_url:string|null; requested_at:string }
export interface AdminAccount { id:string; name:string; email:string; role:string; active:boolean; pending_reports:number }
export interface AdminReport { id:string; reason:string; created_at:string; reporter:string; reported_user_id:string; reported_user:string }
export interface AdminSkill { id:string; name:string; category:string; description:string|null }
export interface AdminCatalog { skills:AdminSkill[]; zones:string[] }
export interface AdminEmailEvent { id:string; recipient:string; name:string; title:string; message:string; type:string; created_at:string; is_read:boolean }

export const getOverview=(signal?:AbortSignal)=>request<AdminOverview>("/admin/overview",{signal});
export const listBadges=(signal?:AbortSignal)=>request<AdminBadge[]>("/admin/badges",{signal});
export const decideBadge=(id:string,approved:boolean,note?:string)=>request(`/admin/badges/${encodeURIComponent(id)}/decision`,{method:"POST",body:{approved,note}});
export const listAccounts=(q:string,state:string,signal?:AbortSignal)=>request<AdminAccount[]>("/admin/accounts",{query:{q,state},signal});
export const setAccountActive=(id:string,active:boolean)=>request(`/admin/accounts/${encodeURIComponent(id)}`,{method:"PATCH",body:{active}});
export const listReports=(signal?:AbortSignal)=>request<AdminReport[]>("/admin/reports",{signal});
export const resolveReport=(id:string,note:string)=>request(`/admin/reports/${encodeURIComponent(id)}/resolve`,{method:"POST",body:{note}});
export const getCatalog=(signal?:AbortSignal)=>request<AdminCatalog>("/admin/catalog",{signal});
export const createSkill=(body:{name:string;category:string;description:string|null})=>request<AdminSkill>("/admin/catalog/skills",{method:"POST",body});
export const deleteSkill=(id:string)=>request(`/admin/catalog/skills/${encodeURIComponent(id)}`,{method:"DELETE"});
export const listEmailActivity=(signal?:AbortSignal)=>request<AdminEmailEvent[]>("/admin/emails",{signal});
