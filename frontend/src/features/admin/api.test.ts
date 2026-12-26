import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  closeReport,
  createZone,
  deleteSkill,
  errorMessage,
  listAccounts,
  listSkills,
  reviewBadge,
  updateAccount,
  updatePreferences,
  updateProfile,
  updateZone,
} from "./api";

const fetchMock = vi.fn<typeof fetch>();
let token: string | null;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const messageOf = (promise: Promise<unknown>) => promise.then(() => null, errorMessage);

beforeEach(() => {
  token = "abc";
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("localStorage", { getItem: () => token });
});
afterEach(() => vi.unstubAllGlobals());

describe("requêtes", () => {
  it("envoie la page, la recherche encodée et le token", async () => {
    const page = { items: [], total: 0, page: 2, page_size: 20 };
    fetchMock.mockResolvedValue(json(page));

    expect(await listSkills(2, { search: "café & thé" })).toEqual(page);

    const [url, init] = fetchMock.mock.calls[0];
    const { pathname, searchParams } = new URL(String(url));
    expect(pathname).toBe("/admin/skills");
    expect(Object.fromEntries(searchParams)).toEqual({
      page: "2",
      page_size: "20",
      search: "café & thé",
    });
    expect(init?.headers).toEqual({ Authorization: "Bearer abc" });
  });

  it("n'envoie pas d'en-tête Authorization sans token", async () => {
    token = null;
    fetchMock.mockResolvedValue(json({}));

    await listSkills(1, { search: "" });

    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({});
  });

  it("désactive une zone avec PATCH, sans la supprimer", async () => {
    fetchMock.mockResolvedValue(json({ id: "1", name: "Anfa", is_active: false }));

    await updateZone("1", { is_active: false });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/admin\/zones\/1$/);
    expect(init).toMatchObject({ method: "PATCH", body: '{"is_active":false}' });
  });

  it("n'envoie que les filtres remplis", async () => {
    fetchMock.mockResolvedValue(json({}));

    await listAccounts(1, { search: "", role: "talent", status: "" });

    const { pathname, searchParams } = new URL(String(fetchMock.mock.calls[0][0]));
    expect(pathname).toBe("/admin/users");
    expect(Object.fromEntries(searchParams)).toEqual({ page: "1", page_size: "20", role: "talent" });
  });

  it("suspend un compte, clôt un signalement et décide d'un badge avec PATCH", async () => {
    fetchMock.mockImplementation(async () => json({}));

    await updateAccount("1", false);
    await closeReport("2", { status: "rejete", admin_note: "Sans preuve" });
    await reviewBadge("3", "valide");

    const calls = fetchMock.mock.calls.map(([url, init]) => [
      new URL(String(url)).pathname,
      init?.method,
      init?.body,
    ]);
    expect(calls).toEqual([
      ["/admin/users/1", "PATCH", '{"is_active":false}'],
      ["/admin/reports/2", "PATCH", '{"status":"rejete","admin_note":"Sans preuve"}'],
      ["/admin/badges/3", "PATCH", '{"status":"valide"}'],
    ]);
  });

  it("enregistre le nom, et une seule préférence à la fois", async () => {
    fetchMock.mockImplementation(async () => json({}));

    await updateProfile({ first_name: "Salma", last_name: "Alaoui" });
    await updatePreferences({ notify_reports: false });

    const calls = fetchMock.mock.calls.map(([url, init]) => [
      new URL(String(url)).pathname,
      init?.method,
      init?.body,
    ]);
    expect(calls).toEqual([
      ["/admin/me", "PATCH", '{"first_name":"Salma","last_name":"Alaoui"}'],
      ["/admin/me/preferences", "PATCH", '{"notify_reports":false}'],
    ]);
  });

  it("accepte une réponse 204 sans contenu", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(deleteSkill("1")).resolves.toBeUndefined();
  });
});

describe("messages d'erreur", () => {
  it("reprend le message du serveur pour un doublon", async () => {
    fetchMock.mockResolvedValue(json({ detail: "Cette zone existe déjà." }, 409));

    expect(await messageOf(createZone("Anfa"))).toBe("Cette zone existe déjà.");
  });

  it.each([
    [401, { detail: "x" }, "Connectez-vous avec un compte administrateur."],
    [403, { detail: "Accès réservé aux administrateurs." }, "Accès réservé aux administrateurs."],
    [422, { detail: [{ msg: "x" }] }, "Vérifiez les champs saisis."],
    [500, null, "Une erreur est survenue. Réessayez."],
  ])("traduit le statut %i", async (status, body, expected) => {
    fetchMock.mockResolvedValue(json(body, status));

    expect(await messageOf(createZone("Anfa"))).toBe(expected);
  });

  it("signale un serveur injoignable", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    expect(await messageOf(createZone("Anfa"))).toBe("Impossible de joindre le serveur.");
  });
});
