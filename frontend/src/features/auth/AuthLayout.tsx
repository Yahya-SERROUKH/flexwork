import { Link, useLocation } from "react-router-dom";
import type { ReactNode } from "react";

import { SiteFooter } from "./SiteFooter";
import { BRAND_NAME } from "./constants";

interface AuthLayoutProps {
  children: ReactNode;
  view?: "login" | "talent" | "client";
}

export function AuthLayout({ children, view }: AuthLayoutProps) {
  const location = useLocation();
  const side = view === "login" ? "left" : "right";
  return (
    <div className="flex min-h-screen flex-col bg-[#faf7f1] text-[#1C2E6B]">
      <header className="border-b border-[#1C2E6B]/10 bg-white/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <span aria-hidden="true" className="brand-mark">w</span>
            {BRAND_NAME}
          </Link>
          <nav className="flex items-center gap-2 sm:gap-6 text-xs sm:text-sm font-medium">
            <Link to="/" className="hidden sm:inline hover:underline">
              Accueil
            </Link>
            <div className={view ? "auth-switch nav-switch" : "flex gap-3"} data-side={side}
              data-arriving={view && location.state?.fromSide && location.state.fromSide !== side ? side : undefined}>
              <Link to="/auth/connexion" state={{ fromSide: side }} aria-current={view === "login" ? "page" : undefined}>Se connecter</Link>
              <Link to="/auth/inscription" state={{ fromSide: side }} aria-current={view && view !== "login" ? "page" : undefined}>S’inscrire</Link>
            </div>
          </nav>
        </div>
      </header>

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
