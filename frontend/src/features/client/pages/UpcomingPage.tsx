import { ButtonLink } from "../../../components/Button";
import { EmptyState } from "../../../components/Feedback";
import PageTitle from "../../../components/PageTitle";

/** Écran prévu dans la maquette mais pas encore développé. */
export default function UpcomingPage({ title }: { title: string }) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <EmptyState title="Bientôt disponible">
        <p className="text-muted">Cet écran arrive dans une prochaine étape du projet.</p>
        <ButtonLink to="/client/recherche">Rechercher un talent</ButtonLink>
      </EmptyState>
    </>
  );
}
