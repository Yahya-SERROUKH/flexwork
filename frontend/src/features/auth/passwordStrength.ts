export type PasswordRuleKey = "length" | "lowercase" | "uppercase" | "digit" | "symbol";

export interface PasswordRuleResult {
  key: PasswordRuleKey;
  label: string;
  passed: boolean;
}

export interface PasswordStrengthResult {
  rules: PasswordRuleResult[];
  passedCount: number;
}

const RULES: Array<{ key: PasswordRuleKey; label: string; test: (value: string) => boolean }> = [
  { key: "length", label: "10 caractères minimum", test: (value) => value.length >= 10 },
  { key: "lowercase", label: "Au moins une minuscule", test: (value) => /[a-z]/.test(value) },
  { key: "uppercase", label: "Au moins une majuscule", test: (value) => /[A-Z]/.test(value) },
  { key: "digit", label: "Au moins un chiffre", test: (value) => /\d/.test(value) },
  { key: "symbol", label: "Au moins un symbole", test: (value) => /[^A-Za-z0-9]/.test(value) },
];

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const rules = RULES.map((rule) => ({
    key: rule.key,
    label: rule.label,
    passed: rule.test(password),
  }));
  return { rules, passedCount: rules.filter((rule) => rule.passed).length };
}
