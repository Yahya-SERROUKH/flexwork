import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

import { BRAND_NAME } from "./constants";
import { useAuth } from "./AuthContext";

export function SiteFooter() {
  const { user } = useAuth();

  return (
    <footer className="bg-[#1C2E6B] text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-6 py-6">
        <Link to="/" aria-label={BRAND_NAME + " — Accueil"} className="text-xl font-bold tracking-tight">
          {BRAND_NAME}<span aria-hidden="true" className="text-orange-300">.</span>
        </Link>
        <nav aria-label="Pied de page" className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <a href="/#agenda" className="hover:underline">Explorer les disponibilités</a>
          <Link to={user ? "/auth/espace" : "/auth/inscription"}
            className="inline-flex items-center gap-1 font-semibold text-orange-200 hover:underline">
            {user ? "Mon espace" : "Rejoindre Waggle"} <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        </nav>
      </div>
    </footer>
  );
}
