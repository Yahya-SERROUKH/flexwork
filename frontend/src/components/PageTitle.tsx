import type { ReactNode } from "react";

export default function PageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-[28px] leading-tight font-extrabold tracking-tight sm:text-[36px]">
      {children}
    </h1>
  );
}
