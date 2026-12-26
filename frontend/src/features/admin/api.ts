import type {
  Account,
  AccountFilters,
  Activity,
  Badge,
  BadgeDecision,
  BadgeFilters,
  EmailTemplate,
  Page,
  Preferences,
  Profile,
  ProfileInput,
  Report,
  ReportDecision,
  ReportFilters,
  SearchFilters,
  Skill,
  SkillInput,
  Zone,
} from "./types";

const API_URL: string = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const PAGE_SIZE = 20;

// TODO(auth) : à remplacer par le client API et le stockage du token du module auth.
const getToken = () => localStorage.getItem("access_token");

/** Erreur dont le message peut être affiché tel quel à l'utilisateur. */
export class ApiError extends Error {
  /** Statut HTTP. Absent si le serveur n'a pas répondu. */
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

async function readError(response: Response): Promise<string> {
  if (response.status === 401) return "Connectez-vous avec un compte administrateur.";
  if (response.status === 422) return "Vérifiez les champs saisis.";
  const body = await response.json().catch(() => null);
  return typeof body?.detail === "string" ? body.detail : "Une erreur est survenue. Réessayez.";
}

async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${API_URL}/admin${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Impossible de joindre le serveur.");
  }
  if (!response.ok) throw new ApiError(await readError(response), response.status);
  return response.status === 204 ? (undefined as T) : response.json();
}

function listPath(resource: string, page: number, filters: Record<string, string>): string {
  const params = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
  for (const [name, value] of Object.entries(filters)) {
    if (value) params.set(name, value);
  }
  return `/${resource}?${params}`;
}

export const listSkills = (page: number, filters: SearchFilters) =>
  request<Page<Skill>>(listPath("skills", page, filters));
export const createSkill = (data: SkillInput) => request<Skill>("/skills", "POST", data);
export const updateSkill = (id: string, data: SkillInput) =>
  request<Skill>(`/skills/${id}`, "PATCH", data);
export const deleteSkill = (id: string) => request<void>(`/skills/${id}`, "DELETE");

export const listZones = (page: number, filters: SearchFilters) =>
  request<Page<Zone>>(listPath("zones", page, filters));
export const createZone = (name: string) => request<Zone>("/zones", "POST", { name });
export const updateZone = (id: string, data: Partial<Omit<Zone, "id">>) =>
  request<Zone>(`/zones/${id}`, "PATCH", data);

export const listAccounts = (page: number, filters: AccountFilters) =>
  request<Page<Account>>(listPath("users", page, filters));
export const updateAccount = (id: string, isActive: boolean) =>
  request<Account>(`/users/${id}`, "PATCH", { is_active: isActive });

export const listReports = (page: number, filters: ReportFilters) =>
  request<Page<Report>>(listPath("reports", page, filters));
export const closeReport = (id: string, decision: ReportDecision) =>
  request<Report>(`/reports/${id}`, "PATCH", decision);

export const listBadges = (page: number, filters: BadgeFilters) =>
  request<Page<Badge>>(listPath("badges", page, filters));
export const reviewBadge = (id: string, status: BadgeDecision) =>
  request<Badge>(`/badges/${id}`, "PATCH", { status });

export const getActivity = () => request<Activity>("/activity");

export const listEmailTemplates = () => request<EmailTemplate[]>("/email-templates");

export const getProfile = () => request<Profile>("/me");
export const updateProfile = (data: ProfileInput) => request<Profile>("/me", "PATCH", data);
export const updatePreferences = (data: Partial<Preferences>) =>
  request<Profile>("/me/preferences", "PATCH", data);

export const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : "Une erreur est survenue. Réessayez.";
