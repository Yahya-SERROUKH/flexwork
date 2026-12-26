import { Navigate } from "react-router-dom";
import type { RouteObject } from "react-router-dom";
import ClientLayout from "../../layouts/ClientLayout";
import ProtectedRoute from "../../routes/ProtectedRoute";
import BookingsPage from "../missions/pages/BookingsPage";
import CheckInsPage from "../missions/pages/CheckInsPage";
import ScanMissionPage from "../missions/pages/ScanMissionPage";
import ReviewsPage from "../reviews/pages/ReviewsPage";
import WriteReviewPage from "../reviews/pages/WriteReviewPage";
import SearchTalentsPage from "../search/pages/SearchTalentsPage";
import ProposeMissionPage from "./pages/ProposeMissionPage";
import PublicTalentProfilePage from "./pages/PublicTalentProfilePage";
import UpcomingPage from "./pages/UpcomingPage";

export default [
  {
    path: "/client",
    element: (
      <ProtectedRoute role="client">
        <ClientLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="recherche" replace /> },
      { path: "recherche", element: <SearchTalentsPage /> },
      { path: "talents/:talentId", element: <PublicTalentProfilePage /> },
      { path: "talents/:talentId/proposer", element: <ProposeMissionPage /> },
      { path: "reservations", element: <BookingsPage /> },
      { path: "pointage", element: <CheckInsPage /> },
      { path: "reservations/:missionId/scan", element: <ScanMissionPage /> },
      { path: "avis", element: <ReviewsPage /> },
      { path: "reservations/:missionId/avis", element: <WriteReviewPage /> },
      // Écrans suivants de la maquette, à développer.
      { path: "reservations/:missionId/pin", element: <UpcomingPage title="Code PIN" /> },
      { path: "flash", element: <UpcomingPage title="Remplacement Flash" /> },
      { path: "favoris", element: <UpcomingPage title="Vos favoris" /> },
      { path: "parametres", element: <UpcomingPage title="Paramètres" /> },
      { path: "aide", element: <UpcomingPage title="Aide" /> },
      { path: "*", element: <Navigate to="/client/recherche" replace /> },
    ],
  },
] satisfies RouteObject[];
