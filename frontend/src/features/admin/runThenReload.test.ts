import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closeReport, reviewBadge } from "./api";
import { runThenReload } from "./runThenReload";

const fetchMock = vi.fn<typeof fetch>();
const reload = vi.fn();
const decide = () => runThenReload(() => reviewBadge("1", "valide"), reload);

const respond = (status: number, body: unknown) =>
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  fetchMock.mockReset();
  reload.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("localStorage", { getItem: () => "abc" });
});
afterEach(() => vi.unstubAllGlobals());

describe("runThenReload", () => {
  it("recharge la liste après une décision acceptée", async () => {
    respond(200, {});

    await decide();

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("recharge la liste et garde le message si le badge est déjà traité (409)", async () => {
    respond(409, { detail: "Cette demande de badge a déjà été traitée." });

    await expect(decide()).rejects.toThrow(
      "Cette demande de badge a déjà été traitée.",
    );
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("recharge la liste et garde le message si le signalement est déjà clos (409)", async () => {
    respond(409, { detail: "Ce signalement est déjà clos." });
    const close = () => closeReport("1", { status: "traite", admin_note: "Note" });

    await expect(runThenReload(close, reload)).rejects.toThrow("Ce signalement est déjà clos.");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403, 500])("ne recharge pas la liste pour une erreur %i", async (status) => {
    respond(status, null);

    await expect(decide()).rejects.toThrow();
    expect(reload).not.toHaveBeenCalled();
  });

  it("ne recharge pas la liste si le serveur est injoignable", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(decide()).rejects.toThrow(
      "Impossible de joindre le serveur.",
    );
    expect(reload).not.toHaveBeenCalled();
  });
});
