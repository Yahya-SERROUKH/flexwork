import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AdminActivityPage } from "../pages/AdminActivityPage";
import type { Activity } from "../types";
import { ActivityOverview } from "./ActivityOverview";
import { WeeklyMissionsChart } from "./WeeklyMissionsChart";

const html = (element: ReactElement) => renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>);

const weeks = [
  { week_start: "2026-12-07", count: 0 },
  { week_start: "2026-12-14", count: 10 },
  { week_start: "2026-12-21", count: 5 },
];

const activity: Activity = {
  missions_this_month: 1280,
  acceptance_rate: 82,
  active_users_this_week: 214,
  missions_by_week: weeks,
  pending_badges: 3,
  pending_badge_types: ["E-mail", "Étudiant"],
  reported_accounts: 1,
};

const overview = (changes: Partial<Activity> = {}) =>
  html(<ActivityOverview activity={{ ...activity, ...changes }} />);

describe("AdminActivityPage", () => {
  it("affiche le titre et le chargement", () => {
    const output = html(<AdminActivityPage />);

    expect(output).toContain("Activité</h1>");
    expect(output).toContain("Chargement…");
  });
});

describe("les trois cartes", () => {
  it("affichent les chiffres au format français", () => {
    const output = overview();

    expect(output).toMatch(/>1\s280</);
    expect(output).toContain(">82 %<");
    expect(output).toContain("des candidatures");
    expect(output).toContain(">214<");
  });

  it("affichent un tiret, pas 0 %, sans aucune décision", () => {
    const output = overview({ acceptance_rate: null });

    expect(output).toContain(">—<");
    expect(output).toContain("aucune décision pour l’instant");
    expect(output).not.toContain("0 %<");
  });

  it("affichent 0 % quand toutes les candidatures sont refusées", () => {
    expect(overview({ acceptance_rate: 0 })).toContain(">0 %<");
  });
});

describe("À traiter", () => {
  it("affiche les totaux et mène aux bons écrans", () => {
    const output = overview();

    expect(output).toContain("3 demandes de badge");
    expect(output).toContain("E-mail, Étudiant");
    expect(output).toContain("1 compte signalé<");
    expect(output).toMatch(/href="\/admin\/badges"[^>]*>Examiner/);
    expect(output).toMatch(/href="\/admin\/comptes"[^>]*>Modérer/);
  });

  it("n'affiche pas de bouton quand il n'y a rien à traiter", () => {
    const output = overview({ pending_badges: 0, pending_badge_types: [], reported_accounts: 0 });

    expect(output).toContain("0 demande de badge<");
    expect(output).toContain("0 compte signalé<");
    expect(output).not.toContain("<a ");
  });
});

describe("WeeklyMissionsChart", () => {
  const heights = (output: string) => [...output.matchAll(/height:([\d.]+)%/g)].map((m) => +m[1]);

  it("affiche une barre proportionnelle, la valeur et le lundi de chaque semaine", () => {
    const output = html(<WeeklyMissionsChart weeks={weeks} />);

    expect(heights(output)).toEqual([0, 85, 42.5]);
    for (const text of ["7 déc.", "14 déc.", "21 déc.", "<b>10</b>", "<b>5</b>"]) {
      expect(output).toContain(text);
    }
  });

  it("met en valeur la seule semaine en cours et la nomme pour les lecteurs d'écran", () => {
    const output = html(<WeeklyMissionsChart weeks={weeks} />);

    expect(output.match(/bg-\[#2f5190\]/g)).toHaveLength(1);
    expect(output).toContain("Semaine du 21 déc. (en cours) : 5 missions réalisées");
    expect(output).toContain("Semaine du 7 déc. : 0 mission réalisée");
  });

  it("reste correct sans aucune mission", () => {
    const empty = weeks.map((week) => ({ ...week, count: 0 }));

    expect(heights(html(<WeeklyMissionsChart weeks={empty} />))).toEqual([0, 0, 0]);
  });
});
