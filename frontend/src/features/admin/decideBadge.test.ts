import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decideBadge } from "./decideBadge";

const fetchMock = vi.fn<typeof fetch>();
const reload = vi.fn();

const respond = (status: number, body: unknown) =>
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  fetchMock.mockReset();
  reload.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("localStorage", { getItem: () => "abc" });
});
afterEach(() => vi.unstubAllGlobals());

describe("decideBadge", () => {
  it("recharge la liste après une décision acceptée", async () => {
    respond(200, {});

    await decideBadge("1", "valide", reload);

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("recharge la liste et garde le message si la demande est déjà traitée (409)", async () => {
    respond(409, { detail: "Cette demande de badge a déjà été traitée." });

    await expect(decideBadge("1", "valide", reload)).rejects.toThrow(
      "Cette demande de badge a déjà été traitée.",
    );
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each([401, 403, 500])("ne recharge pas la liste pour une erreur %i", async (status) => {
    respond(status, null);

    await expect(decideBadge("1", "refuse", reload)).rejects.toThrow();
    expect(reload).not.toHaveBeenCalled();
  });

  it("ne recharge pas la liste si le serveur est injoignable", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(decideBadge("1", "refuse", reload)).rejects.toThrow(
      "Impossible de joindre le serveur.",
    );
    expect(reload).not.toHaveBeenCalled();
  });
});
