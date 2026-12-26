import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

interface BaseProps {
  label: string;
  error?: string;
  hint?: string;
}

type TextFieldProps = BaseProps & InputHTMLAttributes<HTMLInputElement>;

type SelectFieldProps = BaseProps & SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode };

function controlClass(error?: string): string {
  return `w-full rounded-lg border bg-white px-3 py-2.5 text-base sm:text-sm outline-none transition placeholder:text-[#9CA3AF] focus:border-[#1C2E6B] ${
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
  const id = useId();
  const [visible, setVisible] = useState(false);
  const password = inputProps.type === "password";
  return (
    <div>
      <label htmlFor={inputProps.id ?? id} className="mb-1 block text-sm font-medium">{label}</label>
      <div className="relative">
        <input {...inputProps} id={inputProps.id ?? id} type={password && visible ? "text" : inputProps.type}
          aria-invalid={Boolean(error)} aria-describedby={error || hint ? id + "-feedback" : undefined}
          className={controlClass(error) + (password ? " pr-12" : "")} />
        {password && <button type="button" aria-label={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-0 grid w-11 place-items-center">
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>}
      </div>
      <div id={id + "-feedback"}><Feedback error={error} hint={hint} /></div>
    </div>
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
