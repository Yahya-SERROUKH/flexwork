import { AdminAccountsPage } from "./pages/AdminAccountsPage";
import { AdminActivityPage } from "./pages/AdminActivityPage";
import { AdminBadgesPage } from "./pages/AdminBadgesPage";
import { AdminCatalogPage } from "./pages/AdminCatalogPage";

export default [
  { path: "/admin", element: <AdminActivityPage /> },
  { path: "/admin/badges", element: <AdminBadgesPage /> },
  { path: "/admin/comptes", element: <AdminAccountsPage /> },
  { path: "/admin/catalogue", element: <AdminCatalogPage /> },
];
