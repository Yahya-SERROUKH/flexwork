const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/$/, "");

const NETWORK_ERROR = "Le serveur ne répond pas. Vérifiez votre connexion puis réessayez.";
const GENERIC_ERROR = "Une erreur est survenue. Réessayez dans un instant.";
const INVALID_DATA_ERROR = "Certaines informations ne sont pas valides. Vérifiez votre saisie.";
/** Préfixe ajouté par Pydantic aux messages de nos propres validations. */
const VALIDATION_PREFIX = "Value error, ";

/** Erreur dont le message peut être affiché tel quel à l'utilisateur. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : GENERIC_ERROR;
}

let onUnauthorized: () => void = () => {};

/** Appelée quand la session a expiré, pour revenir à l'écran de connexion. */
export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

type QueryValue = string | number | undefined | null;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Record<string, QueryValue | readonly string[]>;
  signal?: AbortSignal;
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, signal } = options;
  let response: Response;
  try {
    response = await fetch(API_URL + path + toQueryString(query), {
      method,
      signal,
      // Le jeton est dans un cookie HttpOnly : le navigateur le joint lui-même.
      credentials: "include",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, NETWORK_ERROR);
  }

  if (!response.ok) {
    if (response.status === 401) onUnauthorized();
    throw new ApiError(response.status, await readErrorMessage(response));
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

function toQueryString(query: RequestOptions["query"]): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    for (const item of Array.isArray(value) ? value : [value]) params.append(name, String(item));
  }
  const text = params.toString();
  return text && `?${text}`;
}

async function readErrorMessage(response: Response): Promise<string> {
  const detail: unknown = await response.json().then(
    (content: { detail?: unknown } | null) => content?.detail,
    () => undefined,
  );
  if (typeof detail === "string" && response.status < 500) return detail;
  if (!Array.isArray(detail)) return GENERIC_ERROR;
  const messages = detail.map((item: { msg?: unknown }) => String(item.msg ?? ""));
  const custom = messages.find((message) => message.startsWith(VALIDATION_PREFIX));
  return custom?.slice(VALIDATION_PREFIX.length) ?? INVALID_DATA_ERROR;
}
