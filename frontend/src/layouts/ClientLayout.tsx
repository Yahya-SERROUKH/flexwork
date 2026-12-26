import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/client";
import Avatar from "../components/Avatar";
import Dropdown from "../components/Dropdown";
import Icon from "../components/Icon";
import Logo from "../components/Logo";
import NotificationBell from "../features/notifications/components/NotificationBell";
import { getSearchOptions } from "../features/search/api";
import { readSlot, writeCriteria } from "../features/search/criteria";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "../hooks/useQuery";
import { useToast } from "../hooks/useToast";
import { ACCOUNT_MENU, SIDEBAR_MENU, TAB_BAR_MENU, activeUrl } from "./menu";
import type { MenuItem } from "./menu";

export default function ClientLayout() {
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      {isMenuOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
          onClick={() => setIsMenuOpen(false)}
          className="fixed inset-0 z-30 bg-ink/45 lg:hidden"
        />
      )}
      <Sidebar isOpen={isMenuOpen} onNavigate={() => setIsMenuOpen(false)} />
      <div className="min-w-0">
        <TopBar onOpenMenu={() => setIsMenuOpen(true)} />
        <main className="mx-auto grid w-full max-w-[1640px] content-start gap-[22px] px-4 pt-[22px] pb-28 sm:px-8 sm:pt-7 [&>*]:min-w-0">
          <Outlet />
        </main>
        <TabBar />
      </div>
    </div>
  );
}

function useLogout() {
  const { logout } = useAuth();
  const showToast = useToast();
  return () => {
    logout().catch((error: unknown) => showToast(errorMessage(error)));
  };
}

function Sidebar({ isOpen, onNavigate }: { isOpen: boolean; onNavigate: () => void }) {
  const { user } = useAuth();
  const logout = useLogout();
  const name = user?.display_name ?? "";

  return (
    <aside
      aria-label="Menu du compte client"
      className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-60 flex-col gap-1 overflow-y-auto bg-ink px-4 py-6 text-white transition-[translate,visibility] lg:visible lg:sticky lg:top-0 lg:z-auto lg:w-auto lg:translate-x-0 ${isOpen ? "translate-x-0" : "invisible -translate-x-full"}`}
    >
      <Link to="/client/recherche" onClick={onNavigate} className="px-3 pb-5">
        <Logo />
      </Link>
      <nav aria-label="Navigation principale" className="grid gap-1">
        {SIDEBAR_MENU.map(({ title, items }) => (
          <div key={title} className="grid gap-1 pb-3">
            <p className="px-3 pb-1 text-[13px] font-semibold text-white/65">{title}</p>
            {items.map((item) => (
              <SidebarLink key={item.to} item={item} onClick={onNavigate} />
            ))}
          </div>
        ))}
      </nav>
      <div className="mt-auto flex items-center gap-2.5 rounded-2xl bg-white/10 p-3">
        <Avatar name={name} />
        <p className="min-w-0 flex-1 text-sm leading-tight font-bold">
          <span className="block truncate">{name}</span>
          <span className="block text-[13px] font-normal text-white/70">Compte client</span>
        </p>
        <button
          type="button"
          aria-label="Se déconnecter"
          onClick={logout}
          className="grid h-11 w-8 place-items-center"
        >
          <Icon name="out" />
        </button>
      </div>
    </aside>
  );
}

function SidebarLink({ item, onClick }: { item: MenuItem; onClick: () => void }) {
  const isActive = activeUrl(useLocation().pathname) === item.to;
  return (
    <Link
      to={item.to}
      onClick={onClick}
      aria-current={isActive ? "page" : undefined}
      className={`flex min-h-11 items-center gap-3 rounded-[10px] px-3 ${
        isActive
          ? "bg-white font-bold text-ink [&>svg]:text-coral"
          : "font-medium text-white/80 hover:bg-white/10 hover:text-white"
      }`}
    >
      <Icon name={item.icon} filled={item.icon === "star"} />
      {item.label}
    </Link>
  );
}

function TabBar() {
  const active = activeUrl(useLocation().pathname);
  return (
    <nav
      aria-label="Navigation rapide"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {TAB_BAR_MENU.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={active === item.to ? "page" : undefined}
          className={`grid min-h-15 content-center justify-items-center gap-1 text-xs ${
            active === item.to ? "font-bold text-ink [&>svg]:text-coral" : "font-medium text-muted"
          }`}
        >
          <Icon name={item.icon} filled={item.icon === "star"} />
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

function TopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user } = useAuth();
  const logout = useLogout();
  const name = user?.display_name ?? "";
  const menuEntry = "block w-full rounded-[9px] p-3 text-left text-sm hover:bg-canvas";

  return (
    <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-line bg-white px-4 py-3 sm:gap-4 sm:px-8">
      <button
        type="button"
        aria-label="Ouvrir le menu"
        onClick={onOpenMenu}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-canvas lg:hidden"
      >
        <Icon name="menu" />
      </button>
      <QuickSearch />
      <div className="ml-auto flex items-center gap-3.5">
        <NotificationBell missionsUrl="/client/reservations" />
        <Dropdown
          triggerClassName="flex min-h-11 items-center gap-3"
          trigger={
            <>
              <Avatar name={name} />
              <span className="sr-only">Compte {name}</span>
              <b aria-hidden="true" className="hidden lg:inline">
                {name}
              </b>
              <Icon name="down" />
            </>
          }
        >
          {(close) => (
            <>
              {ACCOUNT_MENU.map((item) => (
                <Link key={item.to} to={item.to} onClick={close} className={menuEntry}>
                  {item.label}
                </Link>
              ))}
              <button type="button" onClick={logout} className={menuEntry}>
                Se déconnecter
              </button>
            </>
          )}
        </Dropdown>
      </div>
    </header>
  );
}

/** Compare sans tenir compte des accents ni des majuscules. */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

function QuickSearch() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const options = useQuery("options", getSearchOptions);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = String(new FormData(form).get("texte")).trim();
    if (!text) return;
    const wanted = normalize(text);
    const skill = options.data?.skills.find(({ name }) => normalize(name).startsWith(wanted));
    const criteria = {
      ...readSlot(params), // le créneau déjà choisi est conservé
      ...(skill ? { skillId: skill.id } : { name: text }),
    };
    void navigate({ pathname: "/client/recherche", search: writeCriteria(criteria).toString() });
    form.reset();
  }

  return (
    <form
      role="search"
      onSubmit={handleSubmit}
      className="flex min-w-0 max-w-[420px] flex-1 items-center gap-2.5 rounded-full bg-canvas px-4 text-muted"
    >
      <Icon name="search" />
      <input
        name="texte"
        type="search"
        maxLength={100}
        aria-label="Rechercher un talent ou une compétence"
        placeholder="Rechercher un talent, une compétence…"
        className="min-h-11 w-full min-w-0 bg-transparent text-base text-ink"
      />
    </form>
  );
}
