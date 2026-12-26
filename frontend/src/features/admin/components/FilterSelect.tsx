import { input } from "./styles";

type Props<V extends string> = {
  label: string;
  value: V;
  options: Record<V, string>;
  onChange: (value: V) => void;
};

export function FilterSelect<V extends string>({ label, value, options, onChange }: Props<V>) {
  return (
    <select
      className={input}
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value as V)}
    >
      {(Object.keys(options) as V[]).map((key) => (
        <option key={key} value={key}>
          {options[key]}
        </option>
      ))}
    </select>
  );
}
