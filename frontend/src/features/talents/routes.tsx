import type { RouteObject } from "react-router-dom";
import ProtectedRoute from "../../routes/ProtectedRoute";
import TalentLayout from "../../layouts/TalentLayout";
import TalentDashboardPage from "../talent/pages/TalentDashboardPage";
import TalentAgendaPage from "../talent/pages/TalentAgendaPage";
import TalentProfilePage from "../talent/pages/TalentProfilePage";
import TalentJobSharePage from "../talent/pages/TalentJobSharePage";
import TalentMissionsPage from "../talent/pages/TalentMissionsPage";

export default [{
  path: "/talent",
  element: <ProtectedRoute role="talent"><TalentLayout /></ProtectedRoute>,
  children: [
    { index: true, element: <TalentDashboardPage /> },
    { path: "missions", element: <TalentMissionsPage /> },
    { path: "agenda", element: <TalentAgendaPage /> },
    { path: "profil", element: <TalentProfilePage /> },
    { path: "binome", element: <TalentJobSharePage /> },
  ],
}] satisfies RouteObject[];
