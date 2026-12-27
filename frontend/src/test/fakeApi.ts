import { vi } from "vitest";

interface FakeRequest {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
}

type Handler = (request: FakeRequest) => Response;
export type FakeRoutes = Record<string, Handler | object>;

export function json(content: unknown, status = 200): Response {
  return new Response(JSON.stringify(content), { status });
}

export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/**
 * Remplace le réseau par des réponses fixes, par « MÉTHODE /chemin ».
 * Une requête non prévue renvoie une erreur 404 et reste visible dans `requests`.
 */
export function fakeApi(routes: FakeRoutes) {
  const requests: FakeRequest[] = [];
  vi.stubGlobal("fetch", async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const request: FakeRequest = {
      method: init.method ?? "GET",
      path: url.pathname,
      query: url.searchParams,
      body: typeof init.body === "string" ? JSON.parse(init.body) : undefined,
    };
    requests.push(request);
    const route = routes[`${request.method} ${request.path}`];
    if (route === undefined) return json({ detail: "Route non prévue" }, 404);
    return typeof route === "function" ? (route as Handler)(request) : json(route);
  });
  const sentTo = (method: string, path: string) =>
    requests.filter((request) => request.method === method && request.path === path);
  return { requests, sentTo };
}
