import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { PagedListState } from "../hooks/usePagedList";
import { AdminCatalogPage } from "../pages/AdminCatalogPage";
import type { Zone } from "../types";
import { CatalogList } from "./CatalogList";
import { SkillForm } from "./SkillForm";
import { SkillRow } from "./SkillRow";
import { ZoneRow } from "./ZoneRow";

// Affichage seulement : tester les clics demande jsdom (voir NOTES_ADMIN.md).
const html = (element: ReactElement) => renderToStaticMarkup(element);
const noop = () => {};

const skill = { id: "1", name: "Barista", category: "Restauration", description: "Café" };
const zone: Zone = { id: "1", name: "Anfa", is_active: true };

function zoneList(state: Partial<PagedListState<Zone, { search: string }>>): string {
  const list = {
    data: null,
    error: null,
    filters: { search: "" },
    changeFilters: noop,
    changePage: noop,
    reload: noop,
    ...state,
  };
  return html(<CatalogList label="zones" list={list} renderItem={(item) => item.name} />);
}

const page = (items: Zone[], total = items.length, current = 1) => ({
  items,
  total,
  page: current,
  page_size: 20,
});

describe("AdminCatalogPage", () => {
  it("affiche les deux cartes et leur chargement", () => {
    const output = html(<AdminCatalogPage />);

    expect(output).toContain("Compétences et zones</h1>");
    expect(output).toContain("Nouvelle compétence");
    expect(output).toContain("Nouveau quartier");
    expect(output.match(/Chargement…/g)).toHaveLength(2);
  });
});

describe("CatalogList", () => {
  it("affiche l'erreur et un bouton pour réessayer", () => {
    const output = zoneList({ error: "Impossible de joindre le serveur." });

    expect(output).toContain('role="alert"');
    expect(output).toContain("Impossible de joindre le serveur.");
    expect(output).toContain("Réessayer");
    expect(output).not.toContain("Chargement…");
  });

  it("distingue une liste vide d'une recherche sans résultat", () => {
    expect(zoneList({ data: page([]) })).toContain("Aucun élément dans les zones.");
    expect(zoneList({ data: page([]), filters: { search: "x" } })).toContain("Aucun résultat");
  });

  it("affiche la pagination seulement s'il y a plusieurs pages", () => {
    expect(zoneList({ data: page([zone]) })).not.toContain("Page 1");

    const output = zoneList({ data: page([zone], 41, 3) });
    expect(output).toContain("Page 3 sur 3");
    expect(output).toMatch(/disabled=""[^>]*>Suivant/);
    expect(output).not.toMatch(/disabled=""[^>]*>Précédent/);
  });
});

describe("lignes", () => {
  it("affiche une compétence et ses actions", () => {
    const output = html(<SkillRow skill={skill} onChange={noop} />);

    for (const text of ["Barista", "Restauration", "Café", "Modifier Barista", "Retirer Barista"]) {
      expect(output).toContain(text);
    }
  });

  it("propose de retirer une zone active et de réactiver une zone désactivée", () => {
    const active = html(<ZoneRow zone={zone} onChange={noop} />);
    const inactive = html(<ZoneRow zone={{ ...zone, is_active: false }} onChange={noop} />);

    expect(active).toContain("Retirer Anfa");
    expect(active).not.toContain("Désactivée");
    expect(inactive).toContain("Réactiver Anfa");
    expect(inactive).toContain("Désactivée");
  });

  it("n'interprète pas le HTML contenu dans un nom", () => {
    const output = html(<ZoneRow zone={{ ...zone, name: "<script>x</script>" }} onChange={noop} />);

    expect(output).not.toContain("<script>");
  });
});

describe("SkillForm", () => {
  it("préremplit le formulaire de modification", () => {
    const output = html(<SkillForm skill={skill} onSubmit={async () => {}} onCancel={noop} />);

    expect(output).toContain('value="Barista"');
    expect(output).toContain('value="Restauration"');
    expect(output).toContain("Enregistrer");
    expect(output).toContain("Annuler");
  });
});
