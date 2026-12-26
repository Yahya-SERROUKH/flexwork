import type { ReactNode } from "react";

import { SiteFooter } from "./SiteFooter";


interface AuthLayoutProps {
  children: ReactNode;
  view?: "login" | "talent" | "client";
}

export function AuthLayout({ children, view }: AuthLayoutProps) {
  return (
    <div className={view ? "auth-screen" : "flex min-h-screen flex-col bg-[#faf7f1] text-[#1C2E6B]"}>
      <main className={view ? "flex flex-1" : "flex flex-1 items-center justify-center px-4 py-10"}>
        <div className={view ? "auth-spread" : "w-full max-w-lg rounded-2xl bg-white p-6"}>
          {view && <aside className="auth-panel">
            <p className="auth-display">{view === "client" ? <>Du renfort,<br /><em>au bon moment.</em></> :
              view === "talent" ? <>Vos talents,<br /><em>à votre rythme.</em></> :
              <>Votre espace,<br /><em>à toute heure.</em></>}</p>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-blue-100">
              {view === "login" ? "Utilisez l’adresse e-mail associée à votre compte Talent ou Client." :
                view === "client" ? "Renseignez votre activité et votre zone pour créer votre espace Client." :
                "Indiquez vos coordonnées et le quartier où vous souhaitez travailler."}
            </p>
            <div aria-hidden="true" className="auth-dial"><i /></div>
          </aside>}
          <div className={view ? "min-w-0 p-5 sm:p-9" : undefined}>{children}</div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
