import { expect, test } from "@playwright/test";

// Lancé en dernier (voir playwright.config.ts) : il modifie les données de démonstration.
test("parcours complet : proposer, annuler, pointer, donner un avis", async ({ page }) => {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));

  await test.step("rechercher et proposer", async () => {
    await page.goto("/client/recherche");
    await page.getByRole("button", { name: "Service en salle" }).click();
    await page.getByLabel("Trier").selectOption("tarif");
    await page.getByRole("link", { name: "Voir le profil de Yassine Amrani" }).click();
    await page.getByRole("link", { name: "Proposer une mission" }).click();
    await page.getByLabel("Titre de la mission").fill("Service du test");
    await page.getByLabel("Description courte").fill("Service en terrasse.");
    await page.getByRole("button", { name: "Envoyer la proposition" }).click();
    await expect(page.getByText("Proposition envoyée à Yassine")).toBeVisible();
  });

  await test.step("annuler la proposition", async () => {
    await page.getByRole("button", { name: "Annuler : Service du test" }).click();
    await page.getByRole("button", { name: "Annuler la réservation" }).click();
    await expect(page.getByText("Réservation annulée")).toBeVisible();
    const row = page.getByRole("listitem", { name: "Service du test" });
    await expect(row.getByText("Annulée")).toBeVisible();
  });

  await test.step("valider le début et la fin", async () => {
    const menu = page.getByRole("navigation", { name: "Navigation principale" });
    await menu.getByRole("link", { name: "Pointage" }).click();
    await page.getByRole("link", { name: "Valider le début : Service en salle du jour" }).click();
    const code = page.getByLabel(/saisissez le code/i);
    await code.fill("FAUX-CODE");
    await page.getByRole("button", { name: "Valider le code" }).click();
    await expect(page.getByRole("alert")).toHaveText(/ne correspond pas/);
    for (const title of ["Valider la fin", "Mission terminée"]) {
      await code.fill(process.env.E2E_QR_CODE ?? "");
      await page.getByRole("button", { name: "Valider le code" }).click();
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
    }
  });

  await test.step("donner un avis visible sur le profil", async () => {
    const comment = `Avis de test ${Date.now()}`;
    await page.getByRole("link", { name: "Donner mon avis" }).click();
    await page.getByRole("radio", { name: "4 sur 5" }).check({ force: true });
    await page.getByLabel(/commentaire/i).fill(comment);
    await page.getByRole("button", { name: "Publier l’avis" }).click();
    await expect(page.getByText("Votre avis sur Yassine est publié")).toBeVisible();
    await expect(page.getByText(comment)).toBeVisible();

    await page.goto("/client/recherche?nom=yassine");
    await page.getByRole("link", { name: "Voir le profil de Yassine Amrani" }).click();
    await expect(page.getByText(comment)).toBeVisible();
  });

  expect(failures).toEqual([]);
});

test("une session fermée ne donne plus accès aux données", async ({ page }) => {
  await page.goto("/client/reservations");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page).toHaveURL(/connexion$/);
  await page.goto("/client/reservations");
  await expect(page).toHaveURL(/connexion$/);
});
