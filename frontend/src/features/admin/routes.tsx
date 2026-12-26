import { AdminAccountsPage } from "./pages/AdminAccountsPage";
import { AdminActivityPage } from "./pages/AdminActivityPage";
import { AdminBadgesPage } from "./pages/AdminBadgesPage";
import { AdminCatalogPage } from "./pages/AdminCatalogPage";
import { AdminEmailsPage } from "./pages/AdminEmailsPage";
import { AdminHelpPage } from "./pages/AdminHelpPage";
import { AdminSettingsPage } from "./pages/AdminSettingsPage";

export default [
  { path: "/admin", element: <AdminActivityPage /> },
  { path: "/admin/badges", element: <AdminBadgesPage /> },
  { path: "/admin/comptes", element: <AdminAccountsPage /> },
  { path: "/admin/catalogue", element: <AdminCatalogPage /> },
  { path: "/admin/emails", element: <AdminEmailsPage /> },
  { path: "/admin/parametres", element: <AdminSettingsPage /> },
  { path: "/admin/aide", element: <AdminHelpPage /> },
];
