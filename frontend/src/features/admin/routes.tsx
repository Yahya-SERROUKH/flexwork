import type { RouteObject } from "react-router-dom";
import ProtectedRoute from "../../routes/ProtectedRoute";
import AdminLayout from "../../layouts/AdminLayout";
import AdminActivityPage from "./pages/AdminActivityPage";
import AdminBadgesPage from "./pages/AdminBadgesPage";
import AdminAccountsPage from "./pages/AdminAccountsPage";
import AdminCatalogPage from "./pages/AdminCatalogPage";
import AdminEmailsPage from "./pages/AdminEmailsPage";

export default [{ path:"/admin", element:<ProtectedRoute role="admin"><AdminLayout/></ProtectedRoute>, children:[
  {index:true,element:<AdminActivityPage/>},
  {path:"badges",element:<AdminBadgesPage/>},
  {path:"comptes",element:<AdminAccountsPage/>},
  {path:"catalogue",element:<AdminCatalogPage/>},
  {path:"emails",element:<AdminEmailsPage/>},
]}] satisfies RouteObject[];
