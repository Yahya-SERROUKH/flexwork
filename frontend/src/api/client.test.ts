import { afterEach, expect, it, vi } from "vitest";
import { fakeApi, json, noContent } from "../test/fakeApi";
import { errorMessage, request, setUnauthorizedHandler } from "./client";

afterEach(() => setUnauthorizedHandler(() => {}));

async function failureOf(promise: Promise<unknown>): Promise<string> {
  return promise.then(
    () => "aucune erreur",
    (error: unknown) => errorMessage(error),
  );
}

it("retire les filtres vides et répète les listes", async () => {
  const { requests } = fakeApi({ "GET /missions": {} });
  await request("/missions", { query: { status: ["a", "b"], zone: "", offset: 0, nom: "é&=" } });
  expect(requests[0].query.toString()).toBe("status=a&status=b&offset=0&nom=%C3%A9%26%3D");
});

it("joint le cookie de session à chaque requête", async () => {
  const fetchSpy = vi.fn(async () => noContent());
  vi.stubGlobal("fetch", fetchSpy);
  await expect(request("/auth/logout", { method: "POST" })).resolves.toBeUndefined();
  expect(fetchSpy).toHaveBeenCalledWith(
    expect.any(String),
    expect.objectContaining({ credentials: "include" }),
  );
});

it("affiche le message du serveur pour une erreur métier", async () => {
  fakeApi({ "GET /x": () => json({ detail: "Mission introuvable" }, 404) });
  expect(await failureOf(request("/x"))).toBe("Mission introuvable");
});

it("affiche le message d'une validation, sans son préfixe technique", async () => {
  const detail = [{ msg: "Field required" }, { msg: "Value error, La date est passée" }];
  fakeApi({ "GET /x": () => json({ detail }, 422) });
  expect(await failureOf(request("/x"))).toBe("La date est passée");
});

it("ne montre jamais le détail d'une erreur interne", async () => {
  fakeApi({ "GET /x": () => json({ detail: "SELECT * FROM users" }, 500) });
  expect(await failureOf(request("/x"))).toMatch(/une erreur est survenue/i);
});

it("explique une panne réseau", async () => {
  vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
  expect(await failureOf(request("/x"))).toMatch(/le serveur ne répond pas/i);
});

it("prévient l'application quand la session a expiré", async () => {
  const handler = vi.fn();
  setUnauthorizedHandler(handler);
  fakeApi({ "GET /x": () => json({ detail: "Session expirée" }, 401) });
  await failureOf(request("/x"));
  expect(handler).toHaveBeenCalledOnce();
});
