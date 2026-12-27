import type { ButtonHTMLAttributes } from "react";
import { Link } from "react-router-dom";
import type { LinkProps } from "react-router-dom";

type Variant = "primary" | "outline" | "danger" | "cream";

const VARIANTS: Record<Variant, string> = {
  primary: "border-brand bg-brand text-white hover:bg-brand-dark",
  outline: "border-line-strong bg-white text-brand hover:bg-mist",
  danger: "border-line-strong bg-white text-danger hover:bg-danger-soft",
  cream: "border-cream bg-cream text-ink hover:bg-peach",
};

function buttonClass(variant: Variant, className: string): string {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-5 text-center text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${VARIANTS[variant]} ${className}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
  className?: string;
}

export function ButtonLink({ variant = "primary", className = "", ...props }: ButtonLinkProps) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}
