import { useState } from "react";
import { useParams } from "react-router-dom";
import { errorMessage } from "../../../api/client";
import Avatar from "../../../components/Avatar";
import BackLink from "../../../components/BackLink";
import { Button, ButtonLink } from "../../../components/Button";
import Card from "../../../components/Card";
import { EmptyState, ErrorMessage, Loading, Notice } from "../../../components/Feedback";
import KeyValue from "../../../components/KeyValue";
import PageTitle from "../../../components/PageTitle";
import { useNow } from "../../../hooks/useNow";
import { useQuery } from "../../../hooks/useQuery";
import { useToast } from "../../../hooks/useToast";
import { formatDirhams, formatScore } from "../../../utils/currency";
import {
  formatInstantTime,
  formatLongDate,
  formatTime,
  formatTimeRange,
} from "../../../utils/date";
import { getMission, reportAbsence, scanMission } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import MissionStatusBadge from "../components/MissionStatusBadge";
import QrCheckIn from "../components/QrCheckIn";
import { checkInUrl } from "../links";
import type { Mission, ScanStep } from "../types";

const TITLES: Partial<Record<Mission["status"], string>> = {
  attribuee: "Valider le début",
  en_cours: "Valider la fin",
  terminee: "Mission terminée",
};

export default function ScanMissionPage() {
  const { missionId = "" } = useParams();
  const mission = useQuery(`mission:${missionId}`, (signal) => getMission(missionId, signal));

  return (
    <>
      <BackLink to="/client/pointage">Pointage</BackLink>
      {mission.error && <ErrorMessage message={mission.error} onRetry={mission.reload} />}
      {!mission.data && !mission.error && <Loading />}
      {mission.data && <CheckIn mission={mission.data} onChange={mission.setData} />}
    </>
  );
}

interface CheckInProps {
  mission: Mission;
  onChange: (mission: Mission) => void;
}

function CheckIn({ mission, onChange }: CheckInProps) {
  return (
    <>
      <div>
        <PageTitle>{TITLES[mission.status] ?? "Pointage"}</PageTitle>
        <p className="text-muted">
          {mission.title}, {formatLongDate(mission.mission_date)} de{" "}
          {formatTimeRange(mission.start_time, mission.end_time)}
        </p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <CheckInAction mission={mission} onChange={onChange} />
        <MissionSummary mission={mission} onChange={onChange} />
      </div>
    </>
  );
}

function CheckInAction({ mission, onChange }: CheckInProps) {
  if (mission.status === "terminee") {
    return (
      <EmptyState title="Le début et la fin sont validés">
        <p className="text-muted">
          {mission.review
            ? "Merci, votre avis est publié."
            : "Merci. Partagez maintenant votre avis."}
        </p>
        <ButtonLink to={`/client/reservations/${mission.id}/avis`}>
          {mission.review ? "Voir mon avis" : "Donner mon avis"}
        </ButtonLink>
      </EmptyState>
    );
  }
  if (mission.status !== "attribuee" && mission.status !== "en_cours") {
    return (
      <EmptyState title="Cette mission ne peut pas être pointée">
        <p className="text-muted">Seule une mission acceptée par le talent peut commencer.</p>
        <ButtonLink to="/client/reservations">Voir vos réservations</ButtonLink>
      </EmptyState>
    );
  }
  if (mission.work_mode === "distance") {
    return (
      <EmptyState title="Cette mission se déroule à distance">
        <p className="text-muted">Elle se valide avec un code PIN, sans QR code.</p>
        <ButtonLink to={checkInUrl(mission)}>Saisir le code PIN</ButtonLink>
      </EmptyState>
    );
  }
  return <Scanner mission={mission} onChange={onChange} />;
}

function Scanner({ mission, onChange }: CheckInProps) {
  const showToast = useToast();
  const now = useNow();
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  const step: ScanStep = mission.status === "attribuee" ? "debut" : "fin";
  const opensAt = mission.check_in_opens_at;
  const isTooEarly = step === "debut" && now < Date.parse(opensAt);

  async function validate(code: string) {
    setError("");
    setIsSending(true);
    try {
      onChange(await scanMission(mission.id, code, step));
      showToast(step === "debut" ? "Début validé, bonne mission !" : "Fin validée");
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setIsSending(false);
    }
  }

  return (
    <div className="grid gap-[18px]">
      {isTooEarly && (
        <Notice>
          Le pointage ouvre {formatLongDate(mission.mission_date)} à {formatInstantTime(opensAt)},
          30 minutes avant le début.
        </Notice>
      )}
      <QrCheckIn
        // Repart d'un champ vide entre le début et la fin.
        key={step}
        disabled={isSending || isTooEarly}
        error={error}
        onCode={(code) => void validate(code)}
      />
    </div>
  );
}

function MissionSummary({ mission, onChange }: CheckInProps) {
  const showToast = useToast();
  const [isReporting, setIsReporting] = useState(false);
  const { talent } = mission;
  const name = talent ? `${talent.first_name} ${talent.last_name}` : "Talent à trouver";

  async function confirmAbsence() {
    const updated = await reportAbsence(mission.id);
    setIsReporting(false);
    onChange(updated);
    showToast("Absence signalée, la mission est annulée");
  }

  return (
    <Card className="grid gap-[18px]" aria-label="Mission">
      <div className="flex items-center gap-3">
        <Avatar name={name} picture={talent?.profile_picture} className="size-14 text-lg" />
        <div>
          <h2 className="font-bold">{name}</h2>
          {talent && talent.reliability_score > 0 && (
            <p className="text-muted">Fiabilité {formatScore(talent.reliability_score)}/5</p>
          )}
        </div>
      </div>
      <dl>
        <KeyValue label="Statut">
          <MissionStatusBadge status={mission.status} />
        </KeyValue>
        <KeyValue label="Début">
          {mission.check_in_at ? `Validé à ${formatInstantTime(mission.check_in_at)}` : "À valider"}
        </KeyValue>
        <KeyValue label="Fin">
          {mission.check_out_at
            ? `Validée à ${formatInstantTime(mission.check_out_at)}`
            : "À valider"}
        </KeyValue>
        <KeyValue label="Montant estimé">{formatDirhams(mission.estimated_amount)}</KeyValue>
      </dl>
      {mission.status === "attribuee" && (
        <>
          <Button
            variant="danger"
            disabled={!mission.can_report_absence}
            onClick={() => setIsReporting(true)}
          >
            Signaler une absence
          </Button>
          {!mission.can_report_absence && (
            <p className="text-[13px] text-muted">
              Possible à partir de {formatTime(mission.start_time)}, si le talent ne se présente
              pas.
            </p>
          )}
        </>
      )}
      {isReporting && talent && (
        <ConfirmDialog
          title={`Signaler l’absence de ${talent.first_name} ?`}
          confirmLabel="Signaler l’absence"
          onClose={() => setIsReporting(false)}
          onConfirm={confirmAbsence}
        >
          <p>La mission sera annulée et le score de fiabilité du talent sera recalculé.</p>
        </ConfirmDialog>
      )}
    </Card>
  );
}
