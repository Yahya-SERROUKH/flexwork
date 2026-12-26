import { screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { json } from "../../test/fakeApi";
import { mission } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";
import type { MissionReview } from "./types";

const WRITE = "/client/reservations/m1/avis";
const done = mission({ status: "terminee", can_cancel: false });
const review: MissionReview = {
  rating: 4,
  punctuality: 3,
  comment: "Très bon service.",
  created_at: "2030-01-16T10:00:00Z",
};

it("publie un avis puis le retrouve dans la liste", async () => {
  const app = renderApp(WRITE, {
    "GET /missions/m1": done,
    "POST /missions/m1/review": () => json({ ...done, review }, 201),
    "GET /missions": { items: [{ ...done, review }], total: 1 },
  });
  await app.user.click(await screen.findByRole("radio", { name: "4 sur 5" }));
  expect(screen.getByText("Très bien")).toBeVisible();
  await app.user.selectOptions(screen.getByLabelText("Ponctualité"), "Léger retard");
  await app.user.type(screen.getByLabelText(/commentaire/i), "Très bon service.");
  await app.user.click(screen.getByRole("button", { name: "Publier l’avis" }));

  expect(await screen.findByText("Merci ! Votre avis sur Omar est publié")).toBeVisible();
  expect(app.currentUrl()).toBe("/client/avis?vue=publies");
  expect(await screen.findByRole("img", { name: "4 sur 5" })).toBeVisible();
  expect(app.sentTo("POST", "/missions/m1/review")[0].body).toEqual({
    rating: 4,
    punctuality: 2,
    comment: "Très bon service.",
  });
  expect(app.sentTo("GET", "/missions").at(-1)?.query.get("reviewed")).toBe("true");
});

it("se remplit au clavier", async () => {
  const app = renderApp(WRITE, { "GET /missions/m1": done });
  const third = await screen.findByRole("radio", { name: "3 sur 5" });
  await app.user.click(third);
  await app.user.keyboard("{ArrowRight}");
  expect(screen.getByRole("radio", { name: "4 sur 5" })).toBeChecked();
});

it("demande une note avant d'envoyer", async () => {
  const app = renderApp(WRITE, { "GET /missions/m1": done });
  await app.user.click(await screen.findByRole("button", { name: "Publier l’avis" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Choisissez une note");
  expect(app.sentTo("POST", "/missions/m1/review")).toHaveLength(0);
  await app.user.click(screen.getByRole("radio", { name: "5 sur 5" }));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("garde la saisie quand l'envoi échoue", async () => {
  const app = renderApp(WRITE, {
    "GET /missions/m1": done,
    "POST /missions/m1/review": () => json({ detail: "Vous avez déjà laissé un avis" }, 409),
  });
  await app.user.click(await screen.findByRole("radio", { name: "2 sur 5" }));
  await app.user.type(screen.getByLabelText(/commentaire/i), "Moyen.");
  await app.user.click(screen.getByRole("button", { name: "Publier l’avis" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("déjà laissé un avis");
  expect(screen.getByLabelText(/commentaire/i)).toHaveValue("Moyen.");
});

it("montre l'avis déjà publié à la place du formulaire", async () => {
  renderApp(WRITE, { "GET /missions/m1": { ...done, review } });
  expect(await screen.findByText("Très bon service.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Publier l’avis" })).toBeNull();
});

it("refuse un avis avant la fin de la mission", async () => {
  renderApp(WRITE, { "GET /missions/m1": mission() });
  expect(await screen.findByText("Il est trop tôt pour donner un avis")).toBeVisible();
});

it("affiche un commentaire comme du texte, jamais comme du HTML", async () => {
  const comment = '<img src=x onerror="alert(1)">';
  renderApp(WRITE, { "GET /missions/m1": { ...done, review: { ...review, comment } } });
  expect(await screen.findByText(comment)).toBeVisible();
  expect(document.querySelector("img[src='x']")).toBeNull();
});

it("sépare les avis à donner et les avis publiés", async () => {
  const app = renderApp("/client/avis", {
    "GET /missions": ({ query }: { query: URLSearchParams }) =>
      query.get("reviewed") === "false"
        ? json({ items: [done], total: 1 })
        : json({ items: [], total: 0 }),
  });
  expect(await screen.findByRole("link", { name: /donner mon avis/i })).toHaveAttribute(
    "href",
    WRITE,
  );
  await app.user.click(screen.getByRole("button", { name: "Publiés" }));
  expect(await screen.findByText("Aucun avis publié")).toBeVisible();
  await waitFor(() => expect(app.currentUrl()).toBe("/client/avis?vue=publies"));
});
