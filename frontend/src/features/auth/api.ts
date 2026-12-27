const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

export type Role = "talent" | "client" | "admin";
export interface AuthUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  totp_enabled: boolean;
  created_at: string;
  display_name?: string;
  zone?: string | null;
}
export interface AuthResponse { message: string; user: AuthUser }
export interface RegisterPayload {
  first_name: string; last_name: string; email: string; password: string;
  phone_number: string; role: "talent" | "client"; consent_accepted: boolean;
  zone?: string; company_name?: string; sector?: string; address?: string;
}
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;
  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...options.headers },
    });
  } catch {
    throw new ApiError(0, "Impossible de contacter le serveur. Réessayez.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof body === "object" && body !== null && "detail" in body ? body.detail : undefined;
    if (Array.isArray(detail)) {
      const errors: Record<string, string> = {};
      for (const item of detail as { loc?: Array<string | number>; msg?: string }[]) {
        errors[String(item.loc?.at(-1) ?? "form")] = item.msg ?? "Valeur invalide";
      }
      throw new ApiError(response.status, Object.values(errors)[0] ?? "Données invalides", errors);
    }
    throw new ApiError(response.status, typeof detail === "string" ? detail : "Une erreur est survenue. Réessayez.");
  }
  return body as T;
}
export { request };

export interface TotpSetup { secret: string; provisioning_uri: string; qr_code_data_uri: string }
export interface LoginMfaResponse { mfa_token: string; totp_enrolled: boolean; totp_setup: TotpSetup | null }
export type LoginStartResponse = { challenge_id: string } | LoginMfaResponse;
export interface TotpActivateResponse extends AuthResponse { backup_codes: string[] }

export function login(email: string, password: string): Promise<LoginStartResponse> {
  return request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
}
export function verifyTotp(mfa_token: string, code: string): Promise<AuthResponse> {
  return request("/auth/mfa/totp/verify", { method: "POST", body: JSON.stringify({ mfa_token, code }) });
}
export function activateTotp(mfa_token: string, code: string): Promise<TotpActivateResponse> {
  return request("/auth/mfa/totp/activate", { method: "POST", body: JSON.stringify({ mfa_token, code }) });
}
export function register(payload: RegisterPayload): Promise<AuthResponse> {
  return request("/auth/register", { method: "POST", body: JSON.stringify(payload) });
}
export function fetchMe(): Promise<AuthUser> { return request("/auth/me"); }
export function getCurrentUser() { return fetchMe(); }
export function logout(): Promise<{ message: string }> { return request("/auth/logout", { method: "POST" }); }
export function verifyLogin(challenge_id: string, code: string): Promise<AuthResponse> {
  return request("/auth/login/verify", { method: "POST", body: JSON.stringify({ challenge_id, code }) });
}
