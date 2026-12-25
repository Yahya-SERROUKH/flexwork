import { Link } from "react-router-dom";
import type { ReactNode } from "react";

import { BRAND_NAME } from "./constants";

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F7EAD8] text-[#1C2E6B]">
      <header className="border-b border-[#1C2E6B]/10 bg-white/70">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
            <span className="inline-block h-5 w-5 rounded-full bg-[#E85B3C]" />
            {BRAND_NAME}
          </Link>
          <nav className="flex items-center gap-6 text-sm font-medium">
            <Link to="/" className="hover:underline">
              Accueil
            </Link>
            <Link to="/auth/inscription" className="hover:underline">
              Créer un compte
            </Link>
            <Link
              to="/auth/connexion"
              className="rounded-full bg-[#1C2E6B] px-4 py-2 text-white hover:bg-[#14224F]"
            >
              Se connecter
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg rounded-2xl border border-[#1C2E6B]/10 bg-white p-8 shadow-sm">
          {children}
        </div>
      </main>

      <footer className="bg-[#F2DFC4] py-3 text-center text-xs text-[#1C2E6B]/70">
        Données personnelles : loi 09-08
      </footer>
    </div>
  );
}
