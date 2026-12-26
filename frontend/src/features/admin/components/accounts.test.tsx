import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminAccountsPage } from "../pages/AdminAccountsPage";
import type { Account, Report } from "../types";
import { AccountRow } from "./AccountRow";
import { ReportForm } from "./ReportForm";
import { ReportItem } from "./ReportItem";

// Affichage seulement : tester les clics demande jsdom (voir NOTES_ADMIN.md).
const html = (element: ReactElement) => renderToStaticMarkup(element);
const noop = () => {};

const account: Account = {
  id: "1",
  name: "Yassine Amrani",
  role: "talent",
  created_at: "2026-09-12T12:00:00Z",
  status: "actif",
};

const report: Report = {
  id: "1",
  reporter: { id: "2", name: "Café Tilila" },
  reported_user: { id: "3", name: "Adil Moussaoui" },
  reason: "Absence sans prévenir",
  status: "en_attente",
  admin_note: null,
  handled_by: null,
  created_at: "2026-11-02T12:00:00Z",
  resolved_at: null,
};

const row = (changes: Partial<Account>) =>
  html(
    <table>
      <tbody>
        <AccountRow account={{ ...account, ...changes }} onChange={noop} />
      </tbody>
    </table>,
  );

describe("AdminAccountsPage", () => {
  it("affiche les comptes puis les signalements, filtrés sur « En attente »", () => {
    const output = html(<AdminAccountsPage />);

    expect(output.indexOf("Comptes</h1>")).toBeGreaterThan(-1);
    expect(output.indexOf("Signalements</h2>")).toBeGreaterThan(output.indexOf("Comptes</h1>"));
    expect(output.match(/Chargement…/g)).toHaveLength(2);
    expect(output).toContain('<option value="en_attente" selected="">En attente</option>');
    expect(output).toContain("Tous les rôles");
  });
});

describe("AccountRow", () => {
  it("affiche le nom, le rôle, la date et le statut", () => {
    const output = row({});

    for (const text of ["Yassine Amrani", "Talent", "12/09/2026", ">Actif<"]) {
      expect(output).toContain(text);
    }
  });

  it("propose la bonne action selon le statut", () => {
    expect(row({ status: "actif" })).toContain("Suspendre Yassine Amrani");
    expect(row({ status: "signale" })).toContain("Suspendre Yassine Amrani");
    expect(row({ status: "signale" })).toContain(">Signalé<");
    expect(row({ status: "suspendu" })).toContain("Réactiver Yassine Amrani");
  });

  it("ne propose aucune action sur un administrateur", () => {
    expect(row({ role: "admin" })).not.toContain("<button");
  });
});

describe("ReportItem", () => {
  it("affiche un signalement en attente avec le bouton Traiter", () => {
    const output = html(<ReportItem report={report} busy={false} onClose={async () => true} />);

    for (const text of [
      "Adil Moussaoui",
      "Signalé par Café Tilila le 02/11/2026",
      "Absence sans prévenir",
      "En attente",
      "Traiter le signalement de Adil Moussaoui",
    ]) {
      expect(output).toContain(text);
    }
  });

  it("affiche la décision d'un signalement clos, sans action", () => {
    const closed: Report = {
      ...report,
      status: "rejete",
      admin_note: "Sans preuve",
      handled_by: { id: "9", name: "Admin Test" },
      resolved_at: "2026-11-03T12:00:00Z",
    };
    const output = html(<ReportItem report={closed} busy={false} onClose={async () => true} />);

    expect(output).toContain("Sans preuve");
    expect(output).toContain("Clos le 03/11/2026 par Admin Test");
    expect(output).not.toContain("<button");
  });

  it("n'interprète pas le HTML contenu dans un motif", () => {
    const output = html(
      <ReportItem report={{ ...report, reason: "<img src=x>" }} busy={false} onClose={async () => true} />,
    );

    expect(output).not.toContain("<img");
  });
});

describe("ReportForm", () => {
  it("rend la décision et la note obligatoires, sans choix par défaut", () => {
    const output = html(<ReportForm busy={false} onSubmit={noop} onCancel={noop} />);

    expect(output.match(/type="radio"[^>]*required=""/g)).toHaveLength(2);
    expect(output).toMatch(/<textarea[^>]*required=""/);
    expect(output).not.toContain("checked");
  });
});
