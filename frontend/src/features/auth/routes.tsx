import type { RouteObject } from "react-router-dom";
import LoginPage from "./pages/LoginPage";

export default [{ path: "/connexion", element: <LoginPage /> }] satisfies RouteObject[];
