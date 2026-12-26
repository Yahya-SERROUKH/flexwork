import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { SCREENS, openScreen } from "./pages.ts";

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

for (const screen of SCREENS) {
  test(`accessibilité WCAG AA : ${screen.name}`, async ({ page }) => {
    await openScreen(page, screen);
    const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
    expect(
      violations.map(({ id, nodes }) => `${id} : ${nodes.map(({ html }) => html).join(" | ")}`),
    ).toEqual([]);
  });
}

test("accessibilité WCAG AA : connexion", async ({ browser }) => {
  const context = await browser.newContext({ storageState: undefined });
  const page = await context.newPage();
  await page.goto("/connexion");
  await page.getByLabel("E-mail").waitFor();
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await context.close();
});
