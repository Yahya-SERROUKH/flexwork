import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

interface BaseProps {
  label: string;
  error?: string;
  hint?: string;
}

type TextFieldProps = BaseProps & InputHTMLAttributes<HTMLInputElement>;

type SelectFieldProps = BaseProps & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode };

function controlClass(error?: string): string {
  return `w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none transition placeholder:text-[#9CA3AF] focus:border-[#1C2E6B] ${
    error ? "border-red-500" : "border-[#E5E7EB]"
  }`;
}

function Feedback({ error, hint }: { error?: string; hint?: string }) {
  if (error) {
    return (
      <span className="mt-1 block text-xs text-red-600" role="alert">
        {error}
      </span>
    );
  }
  return hint ? <span className="mt-1 block text-xs text-[#6B7280]">{hint}</span> : null;
}

export function Field({ label, error, hint, ...inputProps }: TextFieldProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <input className={controlClass(error)} {...inputProps} />
      <Feedback error={error} hint={hint} />
    </label>
  );
}

export function SelectField({ label, error, hint, children, ...selectProps }: SelectFieldProps) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <select className={controlClass(error)} {...selectProps}>
        {children}
      </select>
      <Feedback error={error} hint={hint} />
    </label>
  );
}
