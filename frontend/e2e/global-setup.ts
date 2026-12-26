import { execSync } from "node:child_process";
import { chromium } from "@playwright/test";
import type { FullConfig } from "@playwright/test";

const SEED_COMMAND =
  process.env.E2E_SEED_COMMAND ?? "docker compose exec -T backend python -m app.seed";

/** Recrée les données de démonstration, puis ouvre une session réutilisée par les tests. */
export default async function globalSetup(config: FullConfig) {
  const output = execSync(SEED_COMMAND, { encoding: "utf8" });
  const account = /(\S+@waggle\.test) \/ (\S+)/.exec(output);
  const code = /[A-Z0-9]{4}(?:-[A-Z0-9]{4}){3}/.exec(output);
  if (!account || !code) throw new Error(`Réponse inattendue du seed :\n${output}`);
  process.env.E2E_QR_CODE = code[0];

  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ baseURL: config.projects[0].use.baseURL });
  await page.goto("/connexion");
  await page.getByLabel("E-mail").fill(account[1]);
  await page.getByLabel("Mot de passe").fill(account[2]);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL("**/client/recherche");
  await page.context().storageState({ path: "test-results/session.json" });
  await browser.close();
}
