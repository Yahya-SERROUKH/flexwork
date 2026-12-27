import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

// Reprend le port choisi dans le fichier .env du projet.
if (existsSync("../.env")) process.loadEnvFile("../.env");

/**
 * Tests dans un vrai navigateur, sur l'application déjà lancée par Docker Compose.
 * Ils remettent à zéro les données de démonstration (comptes @waggle.test).
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // Un seul navigateur à la fois : moins de mémoire, et une seule base partagée.
  workers: 1,
  projects: [
    { name: "affichage", testIgnore: "journey.spec.ts" },
    // En dernier : ce parcours modifie les données.
    { name: "parcours", testMatch: "journey.spec.ts", dependencies: ["affichage"] },
  ],
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${process.env.FRONTEND_PORT ?? 5173}`,
    channel: "chrome",
    locale: "fr-FR",
    storageState: "test-results/session.json",
    screenshot: "only-on-failure",
  },
});
