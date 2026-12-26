import { Link, useLocation } from "react-router-dom";
import { BRAND_NAME } from "./constants";

export function PublicHeader() {
  const { pathname } = useLocation();
  if (!["/", "/auth/connexion", "/auth/inscription", "/auth/espace"].includes(pathname)) return null;
  const login = pathname === "/auth/connexion";
  const signup = pathname === "/auth/inscription";
  return <header className="public-header">
    <nav aria-label="Navigation principale" className="public-nav">
      <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight" aria-label={BRAND_NAME + " — Accueil"}>
        <span aria-hidden="true" className="brand-mark">w</span>{BRAND_NAME}
      </Link>
      <div className="auth-switch nav-switch" data-side={login ? "left" : "right"}>
        <Link to="/auth/connexion" aria-current={login ? "page" : undefined}>Se connecter</Link>
        <Link to="/auth/inscription" aria-current={signup ? "page" : undefined}>S’inscrire</Link>
      </div>
    </nav>
  </header>;
}
