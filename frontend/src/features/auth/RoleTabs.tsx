export type AccountRole = "talent" | "client";

interface RoleTabsProps {
  value: AccountRole;
  onChange: (role: AccountRole) => void;
}

export function RoleTabs({ value, onChange }: RoleTabsProps) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Type de compte">
      <button
        type="button"
        role="radio"
        aria-checked={value === "talent"}
        onClick={() => onChange("talent")}
        className={`rounded-xl border px-4 py-3 text-left transition ${
          value === "talent"
            ? "border-[#1C2E6B] bg-[#E8EEF8] text-[#1C2E6B]"
            : "border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#1C2E6B]/40"
        }`}
      >
        <span className="block font-semibold">Talent</span>
        <span className="text-xs">Je propose mes compétences</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={value === "client"}
        onClick={() => onChange("client")}
        className={`rounded-xl border px-4 py-3 text-left transition ${
          value === "client"
            ? "border-[#1C2E6B] bg-[#E8EEF8] text-[#1C2E6B]"
            : "border-[#E5E7EB] bg-white text-[#6B7280] hover:border-[#1C2E6B]/40"
        }`}
      >
        <span className="block font-semibold">Client</span>
        <span className="text-xs">Je cherche un renfort</span>
      </button>
    </div>
  );
}
