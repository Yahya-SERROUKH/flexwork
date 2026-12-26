export type AccountRole = "talent" | "client";

interface RoleTabsProps {
  value: AccountRole;
  onChange: (role: AccountRole) => void;
}

export function RoleTabs({ value, onChange }: RoleTabsProps) {
  return <div className="auth-switch role-switch mb-6" data-side={value === "client" ? "right" : "left"}
    role="group" aria-label="Type de compte">
    {(["talent", "client"] as const).map(role =>
      <button key={role} type="button" aria-pressed={value === role} onClick={() => onChange(role)}>
        <strong>{role === "talent" ? "Talent" : "Client"}</strong>
        <small>{role === "talent" ? "Je propose mes compétences" : "Je cherche un renfort"}</small>
      </button>)}
  </div>;
}
