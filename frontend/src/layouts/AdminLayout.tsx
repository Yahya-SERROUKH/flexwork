import { NavLink, Outlet } from "react-router-dom";
import Logo from "../components/Logo";
import { useAuth } from "../hooks/useAuth";

const links = [["/admin", "Activité"], ["/admin/badges", "Badges"], ["/admin/comptes", "Comptes"], ["/admin/catalogue", "Compétences et zones"], ["/admin/emails", "E-mails"]];
export default function AdminLayout() {
  const { user, logout } = useAuth();
  return <div className="min-h-screen bg-canvas"><header className="sticky top-0 z-20 border-b border-line bg-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3 sm:px-6"><Logo/><nav className="ml-auto flex max-w-full gap-1 overflow-x-auto" aria-label="Administration">{links.map(([to,label])=><NavLink key={to} to={to} end={to==="/admin"} className={({isActive})=>`whitespace-nowrap rounded-full px-3 py-2 text-sm ${isActive?"bg-mist font-bold text-ink":"text-muted hover:bg-canvas"}`}>{label}</NavLink>)}</nav><button type="button" onClick={()=>void logout()} className="min-h-10 rounded-full border border-line px-4 text-sm">{user?.display_name} · Déconnexion</button></div></header><main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 sm:py-9"><Outlet/></main></div>;
}
