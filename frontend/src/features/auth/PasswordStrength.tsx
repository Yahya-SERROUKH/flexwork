import { evaluatePasswordStrength } from "./passwordStrength";

interface PasswordStrengthProps {
  password: string;
}

const LEVELS = [
  { label: "Très faible", color: "bg-red-400", text: "text-red-600" },
  { label: "Faible", color: "bg-orange-400", text: "text-orange-600" },
  { label: "Moyen", color: "bg-amber-400", text: "text-amber-600" },
  { label: "Bon", color: "bg-lime-500", text: "text-lime-700" },
  { label: "Fort", color: "bg-green-500", text: "text-green-700" },
] as const;

export function PasswordStrength({ password }: PasswordStrengthProps) {
  const { rules, passedCount } = evaluatePasswordStrength(password);
  const started = password.length > 0;
  const level = LEVELS[passedCount <= 0 ? 0 : Math.min(passedCount - 1, 4)];

  return (
    <div className="mt-2 space-y-2" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-[#6B7280]">Robustesse du mot de passe</span>
        <span className={`text-xs font-semibold ${started ? level.text : "text-[#6B7280]"}`}>
          {started ? level.label : "Non renseigné"}
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1" aria-hidden="true">
        {LEVELS.map((_, index) => (
          <div
            key={index}
            className={`h-1.5 rounded-full ${started && index < passedCount ? level.color : "bg-[#E5E7EB]"}`}
          />
        ))}
      </div>

      <ul className="space-y-1">
        {rules.map((rule) => (
          <li
            key={rule.key}
            className={`flex items-start gap-2 text-xs ${rule.passed ? "text-green-700" : "text-[#6B7280]"}`}
          >
            <span aria-hidden="true" className="mt-0.5 w-3 shrink-0 text-center">
              {rule.passed ? "✓" : "•"}
            </span>
            <span>
              <span className="sr-only">{rule.passed ? "Respecté : " : "À respecter : "}</span>
              {rule.label}
              {rule.key === "length" && !rule.passed && started ? ` (${password.length}/10)` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
