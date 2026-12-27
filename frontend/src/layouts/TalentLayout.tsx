import { NavLink, Outlet } from "react-router-dom";
import Logo from "../components/Logo";
import NotificationBell from "../features/notifications/components/NotificationBell";
import { useAuth } from "../hooks/useAuth";

const links = [["/talent", "Tableau de bord"], ["/talent/missions", "Missions"], ["/talent/agenda", "Agenda"], ["/talent/profil", "Profil"], ["/talent/binome", "Binôme"]];

export default function TalentLayout() {
  const { user } = useAuth();
  return <div className="min-h-screen bg-canvas">
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-5 px-4 py-3 sm:px-6">
        <Logo />
        <nav aria-label="Espace talent" className="ml-auto flex max-w-full gap-1 overflow-x-auto">
          {links.map(([to, label]) => <NavLink key={to} to={to} end={to === "/talent"} className={({isActive}) => `whitespace-nowrap rounded-full px-3 py-2 text-sm ${isActive ? "bg-mist font-bold text-ink" : "text-muted hover:bg-canvas"}`}>{label}</NavLink>)}
        </nav>
        <NotificationBell missionsUrl="/talent/missions" />
        <span className="hidden text-sm font-semibold sm:inline">{user?.display_name}</span>
      </div>
    </header>
    <main className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 sm:py-9"><Outlet /></main>
  </div>;
}
