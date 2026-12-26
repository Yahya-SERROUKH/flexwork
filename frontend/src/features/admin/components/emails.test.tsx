import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminEmailsPage } from "../pages/AdminEmailsPage";
import type { EmailTemplate } from "../types";
import { EmailBrowser } from "./EmailBrowser";

// Affichage seulement : tester les clics demande jsdom (voir NOTES_ADMIN.md).
const html = (element: ReactElement) => renderToStaticMarkup(element);

const template = (key: string, changes: Partial<EmailTemplate> = {}): EmailTemplate => ({
  key,
  name: `Modèle ${key}`,
  sender: "FlexWork",
  recipient: "Talent",
  subject: `Objet ${key}`,
  body: `Message ${key}`,
  action: `Action ${key}`,
  footer: "Pied de page",
  ...changes,
});

const templates = [template("a"), template("b", { recipient: "Talent et client" }), template("c")];

const browser = (selectedKey: string | null, items = templates) =>
  html(<EmailBrowser templates={items} selectedKey={selectedKey} onSelect={() => {}} />);

describe("AdminEmailsPage", () => {
  it("affiche le titre, le sous-titre et le chargement", () => {
    const output = html(<AdminEmailsPage />);

    expect(output).toContain("E-mails</h1>");
    expect(output).toContain("Aperçu des huit notifications de la version 1.");
    expect(output).toContain("Chargement…");
  });
});

describe("EmailBrowser", () => {
  it("liste tous les modèles et affiche le premier par défaut", () => {
    const output = browser(null);

    for (const { name } of templates) expect(output).toContain(`>${name}</button>`);
    for (const text of ["Objet a", "Message a", "Action a", "Pied de page"]) {
      expect(output).toContain(text);
    }
    expect(output).not.toContain("Message b");
  });

  it("affiche le modèle choisi, et lui seul est marqué dans la liste", () => {
    const output = browser("b");

    expect(output).toContain("FlexWork, à : Talent et client");
    expect(output).toContain("Message b");
    expect(output).not.toContain("Message a");
    expect(output.match(/aria-current="true"/g)).toHaveLength(1);
    expect(output).toMatch(/aria-current="true"[^>]*>Modèle b</);
  });

  it("affiche le bouton de l'e-mail sans le rendre cliquable", () => {
    const output = browser("a");

    expect(output).not.toContain("<a ");
    expect(output.match(/<button/g)).toHaveLength(templates.length);
  });

  it("n'interprète pas le HTML contenu dans un texte", () => {
    expect(browser(null, [template("a", { body: "<img src=x>" })])).not.toContain("<img");
  });

  it("reste correct sans aucun modèle", () => {
    expect(browser(null, [])).toContain("Aucun modèle.");
  });
});
