import { AdminAccountsPage } from "./pages/AdminAccountsPage";
import { AdminBadgesPage } from "./pages/AdminBadgesPage";
import { AdminCatalogPage } from "./pages/AdminCatalogPage";

export default [
  { path: "/admin", element: <h1 className="p-8 text-2xl">admin</h1> },
  { path: "/admin/badges", element: <AdminBadgesPage /> },
  { path: "/admin/comptes", element: <AdminAccountsPage /> },
  { path: "/admin/catalogue", element: <AdminCatalogPage /> },
];
