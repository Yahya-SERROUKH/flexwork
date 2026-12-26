import { describe, expect, it } from "vitest";

import { evaluatePasswordStrength } from "./passwordStrength";

describe("evaluatePasswordStrength", () => {
  it("returns all rules as failed for an empty password", () => {
    const result = evaluatePasswordStrength("");

    expect(result.passedCount).toBe(0);
    expect(result.rules).toHaveLength(5);
    expect(result.rules.every((rule) => rule.passed === false)).toBe(true);
  });

  it("validates each rule independently", () => {
    const result = evaluatePasswordStrength("abc");
    const byKey = Object.fromEntries(result.rules.map((rule) => [rule.key, rule.passed]));

    expect(byKey).toEqual({
      length: false,
      lowercase: true,
      uppercase: false,
      digit: false,
      symbol: false,
    });
  });

  it("marks a strong password as fully compliant", () => {
    const result = evaluatePasswordStrength("Abcdefgh1!");

    expect(result.passedCount).toBe(5);
    expect(result.rules.every((rule) => rule.passed)).toBe(true);
  });

  it("counts the length rule at exactly 10 characters", () => {
    expect(evaluatePasswordStrength("Abcdefg1!").rules.find((r) => r.key === "length")?.passed).toBe(
      false,
    );
    expect(evaluatePasswordStrength("Abcdefg1!x").rules.find((r) => r.key === "length")?.passed).toBe(
      true,
    );
  });
});
