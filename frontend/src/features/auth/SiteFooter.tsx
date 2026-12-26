import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BRAND_NAME } from "./constants";
import { useAuth } from "./AuthContext";

export function SiteFooter() {
  const { user } = useAuth();
  return <footer className="public-footer">
    <div>
      <Link to="/" className="font-semibold">{BRAND_NAME} <span className="font-normal text-slate-500">© {new Date().getFullYear()}</span></Link>
      <nav aria-label="Pied de page">
        <a href="/#agenda">Disponibilités</a>
        <Link to={user ? "/auth/espace" : "/auth/connexion"} className="inline-flex items-center gap-1">
          Mon espace <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </nav>
    </div>
  </footer>;
}
