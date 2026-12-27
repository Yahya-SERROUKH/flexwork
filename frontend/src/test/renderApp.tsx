import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { AppRoutes } from "../App";
import ToastProvider from "../components/ToastProvider";
import AuthProvider from "../features/auth/AuthProvider";
import { fakeApi } from "./fakeApi";
import type { FakeRoutes } from "./fakeApi";
import { client, searchOptions } from "./fixtures";

/** Affiche l'application complète à une adresse donnée, avec un client connecté. */
export function renderApp(url: string, routes: FakeRoutes = {}) {
  const api = fakeApi({
    "GET /auth/me": client,
    "GET /notifications": { items: [], unread_count: 0 },
    "GET /matching/options": searchOptions,
    "GET /matching/talents": { items: [], total: 0 },
    "GET /missions": { items: [], total: 0 },
    ...routes,
  });
  const current = { url };

  function LocationProbe() {
    const { pathname, search } = useLocation();
    current.url = pathname + search;
    return null;
  }

  render(
    <MemoryRouter initialEntries={[url]} useTransitions={false}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
          <LocationProbe />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
  return { ...api, user: userEvent.setup(), currentUrl: () => current.url };
}
