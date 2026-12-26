const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

export type Role = "talent" | "client" | "admin";

export interface AuthUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
}

export interface AuthResponse {
  message: string;
  user: AuthUser;
}

export interface RegisterPayload {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  phone_number: string;
  role: "talent" | "client";
  consent_accepted: boolean;
  zone?: string;
  company_name?: string;
  sector?: string;
  address?: string;
}

interface PydanticErrorItem {
  loc?: Array<string | number>;
  msg?: string;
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

function toApiError(status: number, body: unknown): ApiError {
  const detail = typeof body === "object" && body !== null && "detail" in body
    ? (body as { detail: unknown }).detail
    : undefined;

  if (Array.isArray(detail)) {
    const fieldErrors: Record<string, string> = {};
    for (const item of detail as PydanticErrorItem[]) {
      const field = String(item.loc?.at(-1) ?? "form");
      fieldErrors[field] = item.msg ?? "Valeur invalide";
    }
    const firstMessage = Object.values(fieldErrors)[0] ?? "Données invalides";
    return new ApiError(status, firstMessage, fieldErrors);
  }

  if (typeof detail === "string") {
    return new ApiError(status, detail);
  }

  return new ApiError(status, "Une erreur est survenue. Réessayez.");
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError(0, "Impossible de contacter le serveur. Réessayez.");
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    throw toApiError(response.status, body);
  }

  return body as T;
}

export function login(email: string, password: string): Promise<{ challenge_id: string }> {
  return request<{ challenge_id: string }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function register(payload: RegisterPayload): Promise<AuthResponse> {
  return request<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchMe(): Promise<AuthUser> {
  return request<AuthUser>("/auth/me");
}

export function logout(): Promise<{ message: string }> {
  return request<{ message: string }>("/auth/logout", { method: "POST" });
}


export function verifyLogin(challenge_id: string, code: string) {
  return request<AuthResponse>("/auth/login/verify", {
    method: "POST", body: JSON.stringify({ challenge_id, code }),
  });
}
