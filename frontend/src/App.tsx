import { BrowserRouter, Route, Routes } from "react-router-dom";
import type { RouteObject } from "react-router-dom";

// Les routes de chaque module sont chargées automatiquement
const files = import.meta.glob<RouteObject[]>("./features/*/routes.tsx", {
  eager: true,
  import: "default",
});
const routes = Object.values(files).flat();

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<h1 className="p-8 text-2xl">FlexWork</h1>} />
        {routes.map((r) => (
          <Route key={r.path} path={r.path} element={r.element} />
        ))}
      </Routes>
    </BrowserRouter>
  );
}
