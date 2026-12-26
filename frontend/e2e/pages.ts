import type { Page } from "@playwright/test";

/** Ouvre un écran et attend que ses données soient affichées. */
export interface Screen {
  name: string;
  open: (page: Page) => Promise<void>;
}

async function openFirst(page: Page, url: string, link: RegExp) {
  await page.goto(url);
  await page.getByRole("link", { name: link }).first().click();
}

async function openUrl(page: Page, url: string) {
  await page.goto(url);
}

export const SCREENS: Screen[] = [
  { name: "recherche", open: (page) => openUrl(page, "/client/recherche") },
  {
    name: "fiche talent",
    open: (page) => openFirst(page, "/client/recherche", /voir le profil/i),
  },
  {
    name: "proposer",
    open: (page) => openFirst(page, "/client/recherche", /proposer une mission à/i),
  },
  { name: "réservations", open: (page) => openUrl(page, "/client/reservations") },
  { name: "pointage", open: (page) => openUrl(page, "/client/pointage") },
  { name: "scan", open: (page) => openFirst(page, "/client/pointage", /valider le début/i) },
  { name: "avis", open: (page) => openUrl(page, "/client/avis") },
  {
    name: "donner un avis",
    open: (page) => openFirst(page, "/client/avis", /donner mon avis/i),
  },
  { name: "flash", open: (page) => openUrl(page, "/client/flash") },
];

export async function openScreen(page: Page, screen: Screen) {
  await screen.open(page);
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.waitForLoadState("networkidle");
}
