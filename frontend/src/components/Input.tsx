import { useId } from "react";
import type { ComponentProps, ReactNode } from "react";

const CONTROL =
  "w-full min-h-[46px] rounded-[10px] border border-line-strong bg-white px-3.5 py-2.5 text-base font-normal text-ink aria-invalid:border-danger";

interface ControlProps {
  className: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
}

interface FieldProps {
  label: string;
  error?: string;
  children: (control: ControlProps) => ReactNode;
}

function Field({ label, error, children }: FieldProps) {
  const errorId = useId();
  return (
    <div className="grid content-start gap-1.5 text-[13px] font-medium">
      <label className="grid gap-1.5 text-muted">
        {label}
        {children({
          className: CONTROL,
          "aria-invalid": Boolean(error),
          "aria-describedby": error ? errorId : undefined,
        })}
      </label>
      {error && (
        <span id={errorId} role="alert" className="text-danger-ink">
          {error}
        </span>
      )}
    </div>
  );
}

type WithField<Props> = Props & { label: string; error?: string };

export function Input({ label, error, ...props }: WithField<ComponentProps<"input">>) {
  return (
    <Field label={label} error={error}>
      {(control) => <input {...control} {...props} />}
    </Field>
  );
}

export function TextArea({ label, error, ...props }: WithField<ComponentProps<"textarea">>) {
  return (
    <Field label={label} error={error}>
      {(control) => <textarea rows={3} {...control} {...props} />}
    </Field>
  );
}

export function Select({ label, error, ...props }: WithField<ComponentProps<"select">>) {
  return (
    <Field label={label} error={error}>
      {(control) => <select {...control} {...props} />}
    </Field>
  );
}
