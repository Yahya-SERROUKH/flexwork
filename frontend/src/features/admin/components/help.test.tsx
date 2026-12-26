import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FAQ } from "../faq";
import { AdminHelpPage } from "../pages/AdminHelpPage";

const output = renderToStaticMarkup(<AdminHelpPage />);

describe("AdminHelpPage", () => {
  it("affiche le titre, le sous-titre et les deux thèmes", () => {
    expect(output).toContain("Aide</h1>");
    expect(output).toContain("Les réponses aux questions les plus fréquentes.");
    expect(FAQ.map(({ title }) => title)).toEqual(["Administration", "Missions"]);
    for (const { title } of FAQ) expect(output).toContain(`${title}</h2>`);
  });

  it("affiche les 9 questions, chacune avec sa réponse", () => {
    const items = FAQ.flatMap((section) => section.items);
    const blocks = output.split("<details").slice(1);

    expect(items).toHaveLength(9);
    expect(blocks).toHaveLength(9);
    items.forEach(({ question, answer }, index) => {
      expect(blocks[index]).toContain(`${question}</summary>`);
      expect(blocks[index]).toContain(`${answer}</p>`);
    });
  });

  it("garde « ? » et « : » sur la même ligne que le mot qui précède", () => {
    for (const { question, answer } of FAQ.flatMap((section) => section.items)) {
      expect(question).toMatch(/\u00a0\?$/);
      expect(answer).not.toMatch(/ [?:]/);
    }
  });

  it("n'ouvre que la première question", () => {
    expect(output.match(/<details open=""/g)).toHaveLength(1);
    expect(output.indexOf('<details open=""')).toBe(output.indexOf("<details"));
  });
});
