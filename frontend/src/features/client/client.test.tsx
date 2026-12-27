import { screen, waitFor } from "@testing-library/react";
import { expect, it } from "vitest";
import { json, noContent } from "../../test/fakeApi";
import { mission, talentProfile } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";

const SLOT = "date=2030-01-15&de=10%3A00&a=14%3A00";
const PROPOSE = `/client/talents/t1/proposer?${SLOT}`;

it("affiche la fiche du talent", async () => {
  renderApp(`/client/talents/t1?${SLOT}`, { "GET /talents/t1": talentProfile() });
  expect(await screen.findByRole("heading", { name: "Yassine Amrani" })).toBeVisible();
  expect(screen.getByText("Étudiant vérifié")).toBeVisible();
  expect(screen.getByText("Fiabilité sur 5 missions")).toBeVisible();
  expect(screen.getByText("Expert")).toBeVisible();
  expect(screen.getByText(/votre créneau : mardi 15 janvier/i)).toBeVisible();
  expect(screen.getByRole("img", { name: "5 sur 5" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Proposer une mission" })).toHaveAttribute(
    "href",
    PROPOSE,
  );
});

it("présente un talent sans historique", async () => {
  const reliability = { score: null, client_rating: null, punctuality: null, honored: null };
  renderApp("/client/talents/t1", {
    "GET /talents/t1": talentProfile({
      reliability,
      completed_missions: 0,
      reviews: [],
      bio: null,
      hourly_rate: null,
    }),
  });
  expect(await screen.findByText("Nouveau")).toBeVisible();
  expect(screen.getByText("Aucun avis pour le moment.")).toBeVisible();
});

it("ajoute le talent aux favoris depuis sa fiche", async () => {
  const app = renderApp("/client/talents/t1", {
    "GET /talents/t1": talentProfile(),
    "PUT /clients/me/favorites/t1": noContent,
  });
  await app.user.click(await screen.findByRole("button", { name: "Ajouter aux favoris" }));
  expect(await screen.findByRole("button", { name: "Retirer des favoris" })).toBeVisible();
});

it("signale un talent introuvable", async () => {
  renderApp("/client/talents/t1", {
    "GET /talents/t1": () => json({ detail: "Talent introuvable" }, 404),
  });
  expect(await screen.findByText("Talent introuvable")).toBeVisible();
});

it("envoie une proposition et revient aux missions", async () => {
  const app = renderApp(PROPOSE, {
    "GET /talents/t1": talentProfile(),
    "POST /missions": () => json(mission({ status: "proposee" }), 201),
  });
  const title = await screen.findByLabelText("Titre de la mission");
  expect(screen.getByText(/300/)).toBeVisible(); // 4 h à 75 DH
  expect(screen.getByLabelText("Lieu")).toHaveValue("Café Tilila, Gauthier");
  await app.user.type(title, "Service du brunch");
  await app.user.type(screen.getByLabelText("Description courte"), "Service en terrasse.");
  await app.user.click(screen.getByRole("button", { name: "Envoyer la proposition" }));

  expect(await screen.findByText("Proposition envoyée à Yassine")).toBeVisible();
  expect(app.currentUrl()).toBe("/client/reservations");
  expect(app.sentTo("POST", "/missions")[0].body).toEqual({
    talent_id: "t1",
    skill_id: "s1",
    title: "Service du brunch",
    description: "Service en terrasse.",
    work_mode: "presentiel",
    location_or_link: "Café Tilila, Gauthier",
    mission_date: "2030-01-15",
    start_time: "10:00",
    end_time: "14:00",
  });
});

it("signale les champs incomplets sans rien envoyer", async () => {
  const app = renderApp(PROPOSE, { "GET /talents/t1": talentProfile() });
  await app.user.click(await screen.findByRole("button", { name: "Envoyer la proposition" }));
  expect(await screen.findByLabelText("Titre de la mission")).toBeInvalid();
  expect(screen.getByLabelText("Description courte")).toBeInvalid();
  expect(app.sentTo("POST", "/missions")).toHaveLength(0);

  await app.user.type(screen.getByLabelText("Titre de la mission"), "B");
  expect(screen.getByLabelText("Titre de la mission")).toBeValid();
  expect(screen.getByLabelText("Description courte")).toBeInvalid();
});

it("demande un lien pour une compétence à distance", async () => {
  const app = renderApp(PROPOSE, { "GET /talents/t1": talentProfile() });
  await app.user.selectOptions(await screen.findByLabelText("Compétence"), "Traduction");
  expect(screen.getByLabelText("Mode")).toHaveValue("distance");
  expect(screen.getByText(/400/)).toBeVisible(); // 4 h à 100 DH
  const link = screen.getByLabelText("Lien de la réunion");
  await app.user.type(link, "javascript:alert(1)");
  await app.user.click(screen.getByRole("button", { name: "Envoyer la proposition" }));
  expect(link).toBeInvalid();
  expect(app.sentTo("POST", "/missions")).toHaveLength(0);
});

it("garde la saisie quand le talent n'est plus libre", async () => {
  const app = renderApp(PROPOSE, {
    "GET /talents/t1": talentProfile(),
    "POST /missions": () => json({ detail: "Ce talent n’est plus libre" }, 409),
  });
  await app.user.type(await screen.findByLabelText("Titre de la mission"), "Brunch");
  await app.user.type(screen.getByLabelText("Description courte"), "Service en terrasse.");
  await app.user.click(screen.getByRole("button", { name: "Envoyer la proposition" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Ce talent n’est plus libre");
  expect(screen.getByLabelText("Titre de la mission")).toHaveValue("Brunch");
  expect(screen.getByRole("button", { name: "Envoyer la proposition" })).toBeEnabled();
});

it("demande un créneau quand il manque", async () => {
  const app = renderApp("/client/talents/t1/proposer", { "GET /talents/t1": talentProfile() });
  await app.user.click(await screen.findByRole("link", { name: "Choisir un créneau" }));
  await waitFor(() => expect(app.currentUrl()).toBe("/client/recherche"));
});

it("abandonne et retrouve la recherche", async () => {
  const app = renderApp(PROPOSE, { "GET /talents/t1": talentProfile() });
  await app.user.click(await screen.findByRole("link", { name: "Abandonner" }));
  expect(app.currentUrl()).toBe(`/client/recherche?${SLOT}`);
});

it.each(["flash", "favoris", "parametres", "aide", "reservations/m1/pin"])(
  "répond sur l'écran à venir %s",
  async (path) => {
    renderApp(`/client/${path}`);
    expect(await screen.findByText("Bientôt disponible")).toBeVisible();
  },
);

it("ouvre les notifications et les marque comme lues", async () => {
  const notification = {
    id: "n1",
    mission_id: "m1",
    type: "mission",
    title: "Mission acceptée",
    message: "Omar a accepté.",
    is_read: false,
    created_at: "2026-01-10T12:00:00Z",
  };
  const app = renderApp("/client/aide", {
    "GET /notifications": { items: [notification], unread_count: 1 },
    "POST /notifications/read": noContent,
  });
  await app.user.click(await screen.findByRole("button", { name: "Notifications, 1 non lues" }));
  await waitFor(() => expect(app.sentTo("POST", "/notifications/read")).toHaveLength(1));
  await app.user.click(await screen.findByRole("link", { name: /mission acceptée/i }));
  expect(app.currentUrl()).toBe("/client/reservations");
});
