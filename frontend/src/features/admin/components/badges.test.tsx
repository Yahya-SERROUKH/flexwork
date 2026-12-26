import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdminBadgesPage } from "../pages/AdminBadgesPage";
import type { Badge } from "../types";
import { BadgeItem } from "./BadgeItem";

// Affichage seulement : tester les clics demande jsdom (voir NOTES_ADMIN.md).
const html = (element: ReactElement) => renderToStaticMarkup(element);

const badge: Badge = {
  id: "1",
  user: { id: "2", name: "Sara Idrissi" },
  badge_type: "Étudiant",
  proof_url: "https://files.example.com/carte.pdf",
  proof_blocked: false,
  status: "en_attente",
  requested_at: "2026-11-02T12:00:00Z",
  reviewed_by: null,
  reviewed_at: null,
};

const item = (changes: Partial<Badge> = {}) =>
  html(<BadgeItem badge={{ ...badge, ...changes }} busy={false} onDecide={async () => {}} />);

describe("AdminBadgesPage", () => {
  it("affiche le titre, le chargement et le filtre « En attente »", () => {
    const output = html(<AdminBadgesPage />);

    expect(output).toContain("Badges à valider</h1>");
    expect(output).toContain("Chargement…");
    expect(output).toContain('<option value="en_attente" selected="">En attente</option>');
  });
});

describe("BadgeItem", () => {
  it("affiche une demande en attente et ses deux actions", () => {
    const output = item();

    for (const text of [
      ">SI<",
      "Sara Idrissi",
      "Badge Étudiant, demandé le 02/11/2026",
      "Refuser le badge Étudiant de Sara Idrissi",
      "Valider le badge Étudiant de Sara Idrissi",
    ]) {
      expect(output).toContain(text);
    }
  });

  it("ouvre le justificatif dans un nouvel onglet et montre son site", () => {
    const output = item();

    expect(output).toContain('href="https://files.example.com/carte.pdf"');
    expect(output).toContain('target="_blank"');
    expect(output).toContain('rel="noopener noreferrer"');
    expect(output).toContain("Voir le justificatif (files.example.com)");
  });

  it("montre le vrai site d'un lien trompeur", () => {
    expect(item({ proof_url: "https://flexwork.ma@evil.example/x" })).toContain("(evil.example)");
  });

  it("distingue un justificatif absent d'un justificatif bloqué", () => {
    const missing = item({ proof_url: null });
    const blocked = item({ proof_url: null, proof_blocked: true });
    const unreadable = item({ proof_url: "https://a b/" });

    expect(missing).toContain("Aucun justificatif");
    for (const output of [blocked, unreadable]) {
      expect(output).toContain("Justificatif bloqué");
      expect(output).not.toContain("<a ");
    }
  });

  it("affiche une décision passée, sans action", () => {
    const output = item({
      status: "refuse",
      reviewed_by: { id: "9", name: "Admin Test" },
      reviewed_at: "2026-11-03T12:00:00Z",
    });

    expect(output).toContain(">Refusé<");
    expect(output).toContain("Décidé le 03/11/2026 par Admin Test");
    expect(output).not.toContain("<button");
  });
});
