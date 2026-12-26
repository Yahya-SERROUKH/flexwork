import { screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { renderApp } from "../test/renderApp";
import { SIDEBAR_MENU, activeUrl } from "./menu";

const ITEMS = SIDEBAR_MENU.flatMap(({ items }) => items);

it.each(ITEMS)("ouvre « $label » depuis le menu", async ({ label, to }) => {
  const app = renderApp("/client");
  const menu = await screen.findByRole("navigation", { name: "Navigation principale" });
  await app.user.click(within(menu).getByRole("link", { name: label }));
  expect(app.currentUrl()).toBe(to);
  expect(within(menu).getByRole("link", { name: label })).toHaveAttribute("aria-current", "page");
  expect(await screen.findByRole("heading", { level: 1 })).toBeVisible();
});

it.each([
  ["/client/talents/t1/proposer", "/client/recherche"],
  ["/client/reservations", "/client/reservations"],
  ["/client/reservations/m1/scan", "/client/pointage"],
  ["/client/reservations/m1/avis", "/client/avis"],
])("à l'adresse %s, une seule entrée est active", (pathname, expected) => {
  expect(activeUrl(pathname)).toBe(expected);
});
