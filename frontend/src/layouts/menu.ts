import type { IconName } from "../components/Icon";

export interface MenuItem {
  to: string;
  label: string;
  icon: IconName;
  /** Autres adresses pour lesquelles l'entrée reste sélectionnée. */
  alsoActiveOn?: RegExp;
}

const SEARCH: MenuItem = {
  to: "/client/recherche",
  label: "Rechercher",
  icon: "search",
  alsoActiveOn: /^\/client\/talents\//,
};
const BOOKINGS: MenuItem = { to: "/client/reservations", label: "Réservations", icon: "brief" };
const CHECK_INS: MenuItem = {
  to: "/client/pointage",
  label: "Pointage",
  icon: "qr",
  alsoActiveOn: /\/(scan|pin)$/,
};
const REVIEWS: MenuItem = {
  to: "/client/avis",
  label: "Avis",
  icon: "star",
  alsoActiveOn: /^\/client\/reservations\/.+\/avis$/,
};

export const ACCOUNT_MENU: MenuItem[] = [
  { to: "/client/parametres", label: "Paramètres", icon: "gear" },
  { to: "/client/aide", label: "Aide", icon: "help" },
];

export const SIDEBAR_MENU: { title: string; items: MenuItem[] }[] = [
  {
    title: "Trouver un talent",
    items: [
      SEARCH,
      { to: "/client/flash", label: "Flash", icon: "bolt" },
      { to: "/client/favoris", label: "Favoris", icon: "heart" },
    ],
  },
  { title: "Suivre", items: [BOOKINGS, CHECK_INS, REVIEWS] },
  { title: "Compte", items: ACCOUNT_MENU },
];

/** Barre du bas, sur téléphone et tablette. */
export const TAB_BAR_MENU: MenuItem[] = [SEARCH, BOOKINGS, CHECK_INS, REVIEWS];

const ALL_ITEMS = SIDEBAR_MENU.flatMap(({ items }) => items);

/** Une seule entrée active : « Avis » l'emporte sur « Réservations » pour …/reservations/1/avis. */
export function activeUrl(pathname: string): string | undefined {
  const active =
    ALL_ITEMS.find((item) => item.alsoActiveOn?.test(pathname)) ??
    ALL_ITEMS.find((item) => pathname.startsWith(item.to));
  return active?.to;
}
