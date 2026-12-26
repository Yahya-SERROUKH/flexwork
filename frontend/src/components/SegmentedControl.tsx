interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
}

export default function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex max-w-full justify-self-start overflow-x-auto rounded-full bg-mist p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={`min-h-9 rounded-full px-3.5 text-sm whitespace-nowrap ${
            option.value === value ? "bg-white font-bold text-brand" : "font-medium text-muted"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
