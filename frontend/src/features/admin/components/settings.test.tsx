import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminSettingsPage } from "../pages/AdminSettingsPage";
import type { Profile } from "../types";
import { PreferenceSwitch } from "./PreferenceSwitch";
import { ProfileForm } from "./ProfileForm";

// Affichage seulement : tester les clics demande jsdom (voir NOTES_ADMIN.md).
const html = (element: ReactElement) => renderToStaticMarkup(element);

const profile: Profile = {
  first_name: "Salma",
  last_name: "Alaoui",
  email: "salma@example.com",
  preferences: { notify_badges: true, notify_reports: false },
};

const inputs = (output: string) => output.match(/<input[^>]*>/g) ?? [];

describe("AdminSettingsPage", () => {
  it("affiche le titre et le chargement", () => {
    const output = html(<AdminSettingsPage />);

    expect(output).toContain("Paramètres</h1>");
    expect(output).toContain("Chargement…");
  });
});

describe("ProfileForm", () => {
  const output = html(<ProfileForm profile={profile} onSave={async () => profile} />);

  it("remplit le prénom et le nom, obligatoires et limités à 100 caractères", () => {
    const [firstName, lastName] = inputs(output);

    expect(firstName).toContain('value="Salma"');
    expect(lastName).toContain('value="Alaoui"');
    for (const field of [firstName, lastName]) {
      expect(field).toContain("required");
      expect(field).toContain('maxLength="100"');
      expect(field).not.toContain("readOnly");
    }
  });

  it("affiche l'e-mail sans pouvoir le modifier, et explique pourquoi", () => {
    const email = inputs(output)[2];

    expect(email).toContain('value="salma@example.com"');
    expect(email).toContain("readOnly");
    expect(output).toContain("Il ne peut pas encore être modifié ici.");
  });

  it("bloque les boutons tant que rien n'a changé, sans message de confirmation", () => {
    expect(output.match(/<button[^>]*disabled=""/g)).toHaveLength(2);
    expect(output).not.toContain("Modifications enregistrées.");
  });
});

describe("PreferenceSwitch", () => {
  it.each([true, false])("annonce son état : %s", (isOn) => {
    const output = html(
      <PreferenceSwitch
        label="Demandes de badge"
        description="À chaque nouvelle demande."
        isOn={isOn}
        onSave={async () => {}}
      />,
    );

    expect(output).toContain('role="switch"');
    expect(output).toContain(`aria-checked="${isOn}"`);
    expect(output).toContain("Demandes de badge");
    expect(output).toContain("À chaque nouvelle demande.");
  });
});
