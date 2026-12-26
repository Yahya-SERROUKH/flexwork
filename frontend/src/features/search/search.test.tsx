import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { json, noContent } from "../../test/fakeApi";
import { talentMatch } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";

const SLOT = "date=2030-01-15&de=10%3A00&a=14%3A00";
const PAGE = `/client/recherche?${SLOT}`;
const yassine = { items: [talentMatch()], total: 1 };

function lastSearch(app: ReturnType<typeof renderApp>) {
  return Object.fromEntries(app.sentTo("GET", "/matching/talents").at(-1)?.query ?? []);
}

it("affiche une carte par talent libre", async () => {
  const app = renderApp(PAGE, { "GET /matching/talents": yassine });
  const card = await screen.findByRole("article", { name: "Yassine Amrani" });
  expect(card).toHaveTextContent("94 % compatible");
  expect(card).toHaveTextContent("Libre mardi");
  expect(card).toHaveTextContent("Vérifié");
  expect(screen.getByRole("heading", { name: "1 talent libre" })).toBeVisible();
  expect(lastSearch(app)).toMatchObject({
    mission_date: "2030-01-15",
    start_time: "10:00",
    end_time: "14:00",
  });
});

it("applique chaque filtre", async () => {
  const app = renderApp(PAGE, { "GET /matching/talents": yassine });
  await app.user.click(await screen.findByRole("button", { name: "Service en salle" }));
  await app.user.click(screen.getByRole("button", { name: "Sur place" }));
  await app.user.selectOptions(screen.getByLabelText("Tarif maximal"), "90");
  await app.user.selectOptions(screen.getByLabelText("Trier"), "tarif");
  await waitFor(() =>
    expect(lastSearch(app)).toMatchObject({
      skill_id: "s1",
      mode: "presentiel",
      max_rate: "90",
      sort: "tarif",
    }),
  );
  expect(screen.getByRole("button", { name: "Service en salle" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await app.user.click(screen.getByRole("button", { name: "Service en salle" }));
  await waitFor(() => expect(lastSearch(app)).not.toHaveProperty("skill_id"));
});

it("change de créneau et corrige une fin devenue trop tôt", async () => {
  const app = renderApp(PAGE);
  await screen.findByText("Aucun talent libre sur ce créneau");
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2030-02-01" } });
  await app.user.selectOptions(screen.getByLabelText("De"), "18:00");
  expect(screen.getByLabelText("À")).toHaveValue("19:00");
  await app.user.selectOptions(screen.getByLabelText("Quartier"), "Anfa");
  await app.user.click(screen.getByRole("button", { name: "Rechercher" }));
  await waitFor(() =>
    expect(lastSearch(app)).toMatchObject({
      mission_date: "2030-02-01",
      start_time: "18:00",
      end_time: "19:00",
      zone: "Anfa",
    }),
  );
});

it("actualise les résultats quand on relance la même recherche", async () => {
  const app = renderApp(PAGE);
  await screen.findByText("Aucun talent libre sur ce créneau");
  const before = app.sentTo("GET", "/matching/talents").length;
  await app.user.click(screen.getByRole("button", { name: "Rechercher" }));
  await waitFor(() =>
    expect(app.sentTo("GET", "/matching/talents").length).toBeGreaterThan(before),
  );
});

it("retire les filtres depuis une recherche sans résultat", async () => {
  const app = renderApp(`${PAGE}&max=70&nom=Zoé`);
  await app.user.click(await screen.findByRole("button", { name: "Retirer les filtres" }));
  await waitFor(() => expect(lastSearch(app)).not.toHaveProperty("max_rate"));
  expect(lastSearch(app)).not.toHaveProperty("name");
  expect(lastSearch(app).mission_date).toBe("2030-01-15");
});

it("ajoute puis retire un favori", async () => {
  const app = renderApp(PAGE, {
    "GET /matching/talents": yassine,
    "PUT /clients/me/favorites/t1": noContent,
    "DELETE /clients/me/favorites/t1": noContent,
  });
  const heart = await screen.findByRole("button", { name: "Favori : Yassine Amrani" });
  await app.user.click(heart);
  expect(heart).toHaveAttribute("aria-pressed", "true");
  expect(await screen.findByText("Yassine ajouté à vos favoris")).toBeVisible();
  await app.user.click(heart);
  expect(heart).toHaveAttribute("aria-pressed", "false");
  expect(app.sentTo("DELETE", "/clients/me/favorites/t1")).toHaveLength(1);
});

it("remet le favori à son état si l'enregistrement échoue", async () => {
  const app = renderApp(PAGE, {
    "GET /matching/talents": yassine,
    "PUT /clients/me/favorites/t1": () => json({ detail: "Talent introuvable" }, 404),
  });
  const heart = await screen.findByRole("button", { name: "Favori : Yassine Amrani" });
  await app.user.click(heart);
  expect(await screen.findByText("Talent introuvable")).toBeVisible();
  expect(heart).toHaveAttribute("aria-pressed", "false");
});

it("charge la page suivante", async () => {
  const lina = talentMatch({ id: "t2", first_name: "Lina" });
  const app = renderApp(PAGE, {
    "GET /matching/talents": ({ query }: { query: URLSearchParams }) =>
      json({ items: [query.get("offset") === "1" ? lina : talentMatch()], total: 2 }),
  });
  await app.user.click(await screen.findByRole("button", { name: "Afficher plus de talents" }));
  expect(await screen.findByRole("article", { name: "Lina Amrani" })).toBeVisible();
  expect(screen.getAllByRole("article")).toHaveLength(2);
  expect(screen.queryByRole("button", { name: "Afficher plus de talents" })).toBeNull();
});

it("propose de réessayer après une erreur", async () => {
  let isDown = true;
  const app = renderApp(PAGE, {
    "GET /matching/talents": () => (isDown ? json({}, 500) : json(yassine)),
  });
  expect(await screen.findByText(/une erreur est survenue/i)).toBeVisible();
  isDown = false;
  await app.user.click(screen.getByRole("button", { name: /réessayer/i }));
  expect(await screen.findByRole("article")).toBeVisible();
});

it("garde le créneau en ouvrant le profil ou la proposition", async () => {
  renderApp(PAGE, { "GET /matching/talents": yassine });
  const card = await screen.findByRole("article");
  const profile = within(card).getByRole("link", { name: /voir le profil/i });
  const propose = within(card).getByRole("link", { name: /proposer/i });
  expect(profile.getAttribute("href")).toContain("/client/talents/t1?date=2030-01-15");
  expect(propose.getAttribute("href")).toContain("/client/talents/t1/proposer?date=2030-01-15");
});

it("cherche un nom depuis la barre du haut", async () => {
  const app = renderApp("/client/reservations");
  const box = await screen.findByRole("searchbox");
  await app.user.type(box, "Omar{Enter}");
  await waitFor(() => expect(lastSearch(app)).toMatchObject({ name: "Omar" }));
  expect(await screen.findByRole("button", { name: /nom : omar/i })).toBeVisible();
});

it("cherche une compétence depuis la barre du haut", async () => {
  const app = renderApp("/client/reservations");
  await app.user.type(await screen.findByRole("searchbox"), "traduction{Enter}");
  await waitFor(() => expect(lastSearch(app)).toMatchObject({ skill_id: "s2" }));
  expect(lastSearch(app)).not.toHaveProperty("name");
});
