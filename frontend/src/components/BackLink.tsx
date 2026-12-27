import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { To } from "react-router-dom";
import Icon from "./Icon";

export default function BackLink({ to, children }: { to: To; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 w-max items-center gap-1.5 font-semibold text-brand"
    >
      <Icon name="left" />
      {children}
    </Link>
  );
}
