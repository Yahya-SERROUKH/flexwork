import { PublicHeader } from "./features/auth/PublicHeader";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import type { RouteObject } from "react-router-dom";

import { AuthProvider } from "./features/auth/AuthProvider";

// Les routes de chaque module sont chargées automatiquement
const files = import.meta.glob<RouteObject[]>("./features/*/routes.tsx", {
  eager: true,
  import: "default",
});
const routes = Object.values(files).flat();

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <PublicHeader />
        <Routes>
          {routes.map((r) => (
            <Route key={r.path} path={r.path} element={r.element} />
          ))}
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
