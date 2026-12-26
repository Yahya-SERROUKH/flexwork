import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError, fetchMe, login, logout, register } from "./api";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("auth API client", () => {
  it("sends credentials: include on login", async () => {
    const fetchMock = mockFetch(202, { challenge_id: "challenge" });

    const result = await login("amina@example.com", "motdepasse10");

    expect("challenge_id" in result && result.challenge_id).toBe("challenge");
    expect(fetchMock).toHaveBeenCalledWith(`${API_URL}/auth/login`, {
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      method: "POST",
      body: JSON.stringify({ email: "amina@example.com", password: "motdepasse10" }),
    });
  });

  it("sends the registration payload with credentials", async () => {
    const fetchMock = mockFetch(201, { message: "Compte créé", user: { id: "2" } });
    const payload = {
      first_name: "Amina",
      last_name: "Zekri",
      email: "amina@example.com",
      password: "motdepasse10",
      phone_number: "+212612345678",
      role: "talent" as const,
      consent_accepted: true,
    };

    await register(payload);

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/auth/register`,
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        body: JSON.stringify(payload),
      }),
    );
  });

  it("loads /auth/me with the HttpOnly cookie", async () => {
    const fetchMock = mockFetch(200, { id: "1", email: "amina@example.com", role: "talent" });

    const user = await fetchMe();

    expect(user.email).toBe("amina@example.com");
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/auth/me`,
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("clears the cookie on logout", async () => {
    const fetchMock = mockFetch(200, { message: "Déconnexion réussie" });

    await logout();

    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/auth/logout`,
      expect.objectContaining({ method: "POST", credentials: "include" }),
    );
  });

  it("exposes the 409 message and 422 field errors", async () => {
    mockFetch(409, { detail: "Cette adresse e-mail est déjà utilisée" });
    await expect(login("amina@example.com", "motdepasse10")).rejects.toMatchObject({
      status: 409,
      message: "Cette adresse e-mail est déjà utilisée",
    });

    mockFetch(422, {
      detail: [{ loc: ["body", "password"], msg: "String should have at least 10 characters" }],
    });
    try {
      await fetchMe();
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(422);
      expect(apiError.fieldErrors.password).toBe("String should have at least 10 characters");
    }
  });

  it("reports network failures cleanly", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));

    await expect(fetchMe()).rejects.toMatchObject({
      status: 0,
      message: "Impossible de contacter le serveur. Réessayez.",
    });
  });
});
