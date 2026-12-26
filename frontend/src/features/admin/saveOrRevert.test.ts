import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./api";
import { saveOrRevert } from "./saveOrRevert";

describe("saveOrRevert", () => {
  it("affiche le nouvel état avant la réponse du serveur, et le garde", async () => {
    const show = vi.fn();
    const save = vi.fn(async () => {
      expect(show).toHaveBeenCalledWith(false);
    });

    await saveOrRevert(false, show, save);

    expect(save).toHaveBeenCalledWith(false);
    expect(show.mock.calls).toEqual([[false]]);
  });

  it("remet l'ancien état et transmet l'erreur si l'enregistrement échoue", async () => {
    const show = vi.fn();
    const error = new ApiError("Impossible de joindre le serveur.");

    await expect(saveOrRevert(false, show, () => Promise.reject(error))).rejects.toBe(error);

    expect(show.mock.calls).toEqual([[false], [true]]);
  });
});
