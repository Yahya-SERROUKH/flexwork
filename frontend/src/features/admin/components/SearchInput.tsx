import { input } from "./styles";

type Props = { label: string; value: string; onChange: (value: string) => void };

export function SearchInput({ label, value, onChange }: Props) {
  return (
    <input
      className={input}
      type="search"
      aria-label={label}
      placeholder="Rechercher…"
      maxLength={150}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
