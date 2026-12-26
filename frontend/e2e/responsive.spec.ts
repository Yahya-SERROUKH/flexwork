import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { SCREENS, openScreen } from "./pages.ts";

const DEVICES = [
  { name: "petit téléphone", width: 320, height: 568 },
  { name: "téléphone", width: 390, height: 844 },
  { name: "téléphone couché", width: 844, height: 390 },
  { name: "tablette", width: 768, height: 1024 },
  { name: "tablette couchée", width: 1024, height: 768 },
  { name: "portable", width: 1366, height: 768 },
  { name: "bureau", width: 1920, height: 1080 },
  { name: "très grand écran", width: 2560, height: 1440 },
];
/** À partir de cette largeur, le menu de gauche remplace la barre du bas. */
const SIDEBAR_WIDTH = 1024;

/** Éléments coupés par le bord de l'écran, et défilement horizontal de la page. */
function findOverflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const { clientWidth, scrollWidth } = document.documentElement;
    const cut = [...document.querySelectorAll("header *, main *")].filter((element) => {
      const { width, left, right } = element.getBoundingClientRect();
      // Les onglets de statut défilent volontairement ; les dessins sont décoratifs.
      const isExpected = element.closest("[role=group], [aria-hidden=true], .sr-only");
      return !isExpected && width > 1 && (right > clientWidth + 1 || left < -1);
    });
    const problems = cut.map((element) => element.outerHTML.slice(0, 120));
    if (scrollWidth > clientWidth) problems.push(`page large de ${scrollWidth} px`);
    return problems;
  });
}

for (const screen of SCREENS) {
  test(`aucun débordement : ${screen.name}`, async ({ page }) => {
    await openScreen(page, screen);
    for (const { name, width, height } of DEVICES) {
      await page.setViewportSize({ width, height });
      expect(await findOverflow(page), `${name} (${width} px)`).toEqual([]);
    }
  });
}

for (const { name, ...viewport } of DEVICES) {
  test(`navigation : ${name} (${viewport.width} px)`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/client/recherche");
    const menu = page.getByRole("navigation", { name: "Navigation principale" });
    const tabs = page.getByRole("navigation", { name: "Navigation rapide" });
    if (viewport.width >= SIDEBAR_WIDTH) {
      await expect(menu).toBeVisible();
      await expect(tabs).toBeHidden();
    } else {
      await expect(menu).toBeHidden();
      await tabs.getByRole("link", { name: "Réservations" }).click();
      await expect(page).toHaveURL(/reservations$/);
      await page.getByRole("button", { name: "Ouvrir le menu" }).click();
    }
    await menu.getByRole("link", { name: "Avis" }).click();
    await expect(page.getByRole("heading", { name: "Vos avis" })).toBeVisible();
  });
}
