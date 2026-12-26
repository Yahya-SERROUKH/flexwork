import { expect, it } from "vitest";
import { formatDirhams, formatScore } from "./currency";
import { formatDuration, formatTime, formatTimeRange, hoursBetween, isIsoDate } from "./date";

it("écrit les montants en dirhams", () => {
  expect(formatDirhams(1250).replace(/\s/g, " ")).toBe("1 250 DH");
  expect(formatDirhams(112.5).replace(/\s/g, " ")).toMatch(/^112,50? DH$/);
});

it("écrit les scores avec une virgule", () => {
  expect(formatScore(4.8)).toBe("4,8");
});

it("écrit les heures à la française", () => {
  expect(formatTime("09:00:00")).toBe("9h");
  expect(formatTime("09:30")).toBe("9h30");
  expect(formatTimeRange("10:00", "14:00")).toMatch(/10h.*14h/);
});

it("calcule une durée", () => {
  expect(hoursBetween("10:00", "12:30")).toBe(2.5);
  expect(formatDuration(2.5).replace(/\s/g, " ")).toMatch(/2 ?h ?30/);
});

it("refuse une date qui n'existe pas", () => {
  expect(isIsoDate("2026-02-28")).toBe(true);
  expect(isIsoDate("2026-02-30")).toBe(false);
});
