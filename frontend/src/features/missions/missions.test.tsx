import { screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { json } from "../../test/fakeApi";
import { mission } from "../../test/fixtures";
import { renderApp } from "../../test/renderApp";

const SCAN = "/client/reservations/m1/scan";

function list(...items: ReturnType<typeof mission>[]) {
  return ({ query }: { query: URLSearchParams }) => {
    const wanted = query.getAll("status");
    const found = items.filter((item) => wanted.length === 0 || wanted.includes(item.status));
    return json({ items: found, total: found.length });
  };
}

it("liste les missions et met en avant celle en cours", async () => {
  const running = mission({
    id: "m2",
    title: "Brunch",
    status: "en_cours",
    can_cancel: false,
    check_in_at: "2030-01-15T13:00:00Z",
  });
  renderApp("/client/reservations", { "GET /missions": list(running, mission()) });
  const banner = await screen.findByRole("link", { name: "Valider la fin à 19h" });
  expect(banner).toHaveAttribute("href", "/client/reservations/m2/scan");
  const row = await screen.findByRole("listitem", { name: "Service du soir" });
  expect(within(row).getByText("Acceptée")).toBeVisible();
  expect(within(row).getByRole("link", { name: /valider le début/i })).toHaveAttribute(
    "href",
    SCAN,
  );
});

it("filtre par statut", async () => {
  const done = mission({ id: "m2", title: "Brunch", status: "terminee", can_cancel: false });
  const app = renderApp("/client/reservations", { "GET /missions": list(done, mission()) });
  await screen.findByRole("listitem", { name: "Service du soir" });
  await app.user.click(screen.getByRole("button", { name: "Terminées" }));
  await waitFor(() =>
    expect(screen.queryByRole("listitem", { name: "Service du soir" })).toBeNull(),
  );
  expect(screen.getByRole("link", { name: /donner mon avis/i })).toBeVisible();
  await app.user.click(screen.getByRole("button", { name: "Refusées ou annulées" }));
  expect(await screen.findByText("Aucune réservation ici pour le moment")).toBeVisible();
});

it("prévient d'une annulation tardive puis annule", async () => {
  let current = mission({ is_late_cancellation: true });
  const app = renderApp("/client/reservations", {
    "GET /missions": (request: { query: URLSearchParams }) => list(current)(request),
    "POST /missions/m1/cancel": () => {
      current = mission({ status: "annulee", can_cancel: false });
      return json(current);
    },
  });
  await app.user.click(await screen.findByRole("button", { name: /^annuler/i }));
  const dialog = screen.getByRole("dialog");
  expect(dialog).toHaveTextContent("moins de 12 heures");
  await app.user.click(within(dialog).getByRole("button", { name: "Annuler la réservation" }));
  expect(await screen.findByText("Annulée")).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("n'annule rien quand on revient en arrière", async () => {
  const app = renderApp("/client/reservations", { "GET /missions": list(mission()) });
  await app.user.click(await screen.findByRole("button", { name: /^annuler/i }));
  await app.user.click(screen.getByRole("button", { name: "Retour" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(app.sentTo("POST", "/missions/m1/cancel")).toHaveLength(0);
});

it("affiche dans la fenêtre une annulation refusée", async () => {
  const app = renderApp("/client/reservations", {
    "GET /missions": list(mission()),
    "POST /missions/m1/cancel": () => json({ detail: "La mission a déjà commencé" }, 409),
  });
  await app.user.click(await screen.findByRole("button", { name: /^annuler/i }));
  await app.user.click(screen.getByRole("button", { name: "Annuler la réservation" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("La mission a déjà commencé");
});

it("valide le début puis la fin avec le code", async () => {
  const started = mission({ status: "en_cours", check_in_at: "2030-01-15T13:00:00Z" });
  const done = { ...started, status: "terminee", check_out_at: "2030-01-15T18:00:00Z" };
  const app = renderApp(SCAN, {
    "GET /missions/m1": mission(),
    "POST /checkin/m1/scan": ({ body }: { body: unknown }) =>
      json((body as { step: string }).step === "debut" ? started : done),
  });
  await app.user.type(await screen.findByLabelText(/saisissez le code/i), " ABCD-1234 ");
  await app.user.click(screen.getByRole("button", { name: "Valider le code" }));

  expect(await screen.findByRole("heading", { name: "Valider la fin" })).toBeVisible();
  expect(screen.getByLabelText(/saisissez le code/i)).toHaveValue("");
  await app.user.type(screen.getByLabelText(/saisissez le code/i), "ABCD-1234");
  await app.user.click(screen.getByRole("button", { name: "Valider le code" }));

  expect(await screen.findByRole("heading", { name: "Mission terminée" })).toBeVisible();
  expect(app.sentTo("POST", "/checkin/m1/scan").map(({ body }) => body)).toEqual([
    { code: "ABCD-1234", step: "debut" },
    { code: "ABCD-1234", step: "fin" },
  ]);
});

it("explique un code refusé", async () => {
  const app = renderApp(SCAN, {
    "GET /missions/m1": mission(),
    "POST /checkin/m1/scan": () => json({ detail: "Ce QR code n’est pas le bon" }, 400),
  });
  await app.user.type(await screen.findByLabelText(/saisissez le code/i), "FAUX");
  await app.user.click(screen.getByRole("button", { name: "Valider le code" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Ce QR code n’est pas le bon");
});

it("bloque le scan avant l'ouverture du pointage", async () => {
  renderApp(SCAN, {
    "GET /missions/m1": mission({ check_in_opens_at: "2099-01-15T12:30:00Z" }),
  });
  expect(await screen.findByText(/le pointage ouvre/i)).toBeVisible();
  expect(screen.getByRole("button", { name: "Scanner le QR code" })).toBeDisabled();
});

it("propose la saisie quand la caméra est refusée", async () => {
  vi.stubGlobal("navigator", {
    ...navigator,
    mediaDevices: {
      getUserMedia: () => Promise.reject(new DOMException("refus", "NotAllowedError")),
    },
  });
  const app = renderApp(SCAN, { "GET /missions/m1": mission() });
  await app.user.click(await screen.findByRole("button", { name: "Scanner le QR code" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("caméra est refusé");
  expect(screen.getByRole("button", { name: "Scanner le QR code" })).toBeEnabled();
});

it("coupe la caméra en quittant la page", async () => {
  const track = { stop: vi.fn() };
  vi.stubGlobal("navigator", {
    ...navigator,
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [track] }) },
  });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  const app = renderApp(SCAN, { "GET /missions/m1": mission() });
  await app.user.click(await screen.findByRole("button", { name: "Scanner le QR code" }));
  await waitFor(() =>
    expect(screen.getByLabelText("Image de la caméra")).not.toHaveClass("invisible"),
  );
  await app.user.click(screen.getAllByRole("link", { name: "Pointage" })[0]);
  await waitFor(() => expect(track.stop).toHaveBeenCalled());
});

it("signale une absence", async () => {
  const app = renderApp(SCAN, {
    "GET /missions/m1": mission({ can_report_absence: true }),
    "POST /missions/m1/absence": mission({ status: "annulee" }),
  });
  await app.user.click(await screen.findByRole("button", { name: "Signaler une absence" }));
  await app.user.click(screen.getByRole("button", { name: "Signaler l’absence" }));
  expect(await screen.findByText("Cette mission ne peut pas être pointée")).toBeVisible();
});

it("oriente une mission à distance vers le code PIN", async () => {
  renderApp(SCAN, { "GET /missions/m1": mission({ work_mode: "distance" }) });
  expect(await screen.findByRole("link", { name: "Saisir le code PIN" })).toHaveAttribute(
    "href",
    "/client/reservations/m1/pin",
  );
});

it("liste les missions à pointer, la plus proche en premier", async () => {
  const app = renderApp("/client/pointage", { "GET /missions": list(mission()) });
  expect(await screen.findByRole("link", { name: /valider le début/i })).toHaveAttribute(
    "href",
    SCAN,
  );
  // L'annulation se fait depuis les réservations.
  expect(screen.queryByRole("button", { name: /annuler/i })).toBeNull();
  const { query } = app.sentTo("GET", "/missions")[0];
  expect(query.getAll("status")).toEqual(["attribuee", "en_cours"]);
  expect(query.get("order")).toBe("prochaines");
});
