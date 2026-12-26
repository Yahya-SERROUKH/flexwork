import { screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { json, noContent } from "../../test/fakeApi";
import { client } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";

const loggedOut = { "GET /auth/me": () => json({ detail: "Connexion requise" }, 401) };

it("demande la connexion puis revient à la page voulue", async () => {
  const app = renderApp("/client/reservations?statut=terminee", {
    ...loggedOut,
    "POST /auth/login": client,
  });
  await app.user.type(await screen.findByLabelText("E-mail"), "salma@waggle.test");
  await app.user.type(screen.getByLabelText("Mot de passe"), "motdepasse");
  await app.user.click(screen.getByRole("button", { name: "Se connecter" }));

  expect(await screen.findByRole("heading", { name: "Vos réservations" })).toBeVisible();
  expect(app.currentUrl()).toBe("/client/reservations?statut=terminee");
  expect(app.sentTo("POST", "/auth/login")[0].body).toEqual({
    email: "salma@waggle.test",
    password: "motdepasse",
  });
});

it("affiche l'erreur de connexion et permet de réessayer", async () => {
  const app = renderApp("/connexion", {
    ...loggedOut,
    "POST /auth/login": () => json({ detail: "E-mail ou mot de passe incorrect" }, 401),
  });
  await app.user.type(await screen.findByLabelText("E-mail"), "salma@waggle.test");
  await app.user.type(screen.getByLabelText("Mot de passe"), "faux");
  await app.user.click(screen.getByRole("button", { name: "Se connecter" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou mot de passe incorrect");
  expect(screen.getByRole("button", { name: "Se connecter" })).toBeEnabled();
});

it("refuse l'espace client à un talent", async () => {
  const app = renderApp("/client/reservations", { "GET /auth/me": { ...client, role: "talent" } });
  expect(await screen.findByText(/ne correspond pas à votre compte/)).toBeVisible();
  expect(app.sentTo("GET", "/missions")).toHaveLength(0);
});

it("se déconnecte", async () => {
  const app = renderApp("/client/reservations", { "POST /auth/logout": noContent });
  await app.user.click(await screen.findByRole("button", { name: "Se déconnecter" }));
  await waitFor(() => expect(app.currentUrl()).toBe("/connexion"));
});

it("revient à la connexion quand la session expire", async () => {
  const app = renderApp("/client/reservations", {
    "GET /missions": () => json({ detail: "Session expirée" }, 401),
  });
  await waitFor(() => expect(app.currentUrl()).toBe("/connexion"));
});
