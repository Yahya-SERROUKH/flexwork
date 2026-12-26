import { AdminCatalogPage } from "./pages/AdminCatalogPage";

export default [
  { path: "/admin", element: <h1 className="p-8 text-2xl">admin</h1> },
  { path: "/admin/catalogue", element: <AdminCatalogPage /> },
];
