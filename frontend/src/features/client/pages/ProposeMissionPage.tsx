import { useState } from "react";
import type { FormEvent } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { errorMessage } from "../../../api/client";
import Avatar from "../../../components/Avatar";
import BackLink from "../../../components/BackLink";
import { Button, ButtonLink } from "../../../components/Button";
import Card from "../../../components/Card";
import { EmptyState, ErrorMessage, Loading } from "../../../components/Feedback";
import { Input, Select, TextArea } from "../../../components/Input";
import KeyValue from "../../../components/KeyValue";
import PageTitle from "../../../components/PageTitle";
import { useAuth } from "../../../hooks/useAuth";
import { useQuery } from "../../../hooks/useQuery";
import { useToast } from "../../../hooks/useToast";
import type { WorkMode } from "../../../types";
import { formatDirhams, formatScore } from "../../../utils/currency";
import { formatDuration, formatLongDate, formatTimeRange, hoursBetween } from "../../../utils/date";
import { proposeMission } from "../../missions/api";
import { readCriteria, readSlot } from "../../search/criteria";
import type { Slot } from "../../search/types";
import { getTalent } from "../api";
import type { TalentProfile, TalentSkill } from "../types";

export default function ProposeMissionPage() {
  const { talentId = "" } = useParams();
  const { search } = useLocation();
  const [params] = useSearchParams();
  const slot = readSlot(params);
  const talent = useQuery(`talent:${talentId}`, (signal) => getTalent(talentId, signal));
  const firstName = talent.data?.first_name;

  return (
    <>
      <BackLink to={{ pathname: `/client/talents/${talentId}`, search }}>
        {firstName ? `Profil de ${firstName}` : "Profil"}
      </BackLink>
      <div>
        <PageTitle>Proposer une mission</PageTitle>
        {firstName && <p className="text-muted">{firstName} recevra votre demande par e-mail.</p>}
      </div>
      {talent.error && <ErrorMessage message={talent.error} onRetry={talent.reload} />}
      {!talent.data && !talent.error && <Loading />}
      {talent.data && !slot && (
        <EmptyState title="Choisissez d’abord un créneau">
          <p className="text-muted">
            La date et les heures permettent de vérifier que {firstName} est libre.
          </p>
          <ButtonLink to="/client/recherche">Choisir un créneau</ButtonLink>
        </EmptyState>
      )}
      {talent.data && slot && (
        <ProposalForm key={talent.data.id} talent={talent.data} slot={slot} search={search} />
      )}
    </>
  );
}

function availableModes(skill: TalentSkill | undefined): WorkMode[] {
  if (!skill) return [];
  return skill.work_mode === "les_deux" ? ["presentiel", "distance"] : [skill.work_mode];
}

const MODE_LABELS: Record<WorkMode, string> = {
  presentiel: "Présentiel",
  distance: "À distance",
};

interface FormErrors {
  title?: string;
  location?: string;
  description?: string;
}

function validate(title: string, location: string, description: string, mode: WorkMode) {
  const errors: FormErrors = {};
  if (title.trim().length < 3) errors.title = "Donnez un titre d’au moins 3 caractères.";
  if (description.trim().length < 10) {
    errors.description = "Décrivez la mission en 10 caractères au moins.";
  }
  if (mode === "distance" && !/^https?:\/\/\S+$/i.test(location.trim())) {
    errors.location = "Indiquez un lien qui commence par https://";
  } else if (location.trim().length < 3) {
    errors.location = "Indiquez le lieu de la mission.";
  }
  return errors;
}

interface ProposalFormProps {
  talent: TalentProfile;
  slot: Slot;
  search: string;
}

function ProposalForm({ talent, slot, search }: ProposalFormProps) {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const showToast = useToast();
  const criteria = readCriteria(params);
  const defaultLocation = [user?.display_name, user?.zone].filter(Boolean).join(", ");

  const [skillId, setSkillId] = useState(
    () =>
      (talent.skills.find((skill) => skill.id === criteria.skillId) ?? talent.skills[0])?.id ?? "",
  );
  const [chosenMode, setChosenMode] = useState<WorkMode>(criteria.mode || "presentiel");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState(defaultLocation);
  const [link, setLink] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [failure, setFailure] = useState("");
  const [isSending, setIsSending] = useState(false);

  const skill = talent.skills.find((item) => item.id === skillId);
  const modes = availableModes(skill);
  // Le mode choisi peut ne pas exister pour la nouvelle compétence.
  const mode = modes.includes(chosenMode) ? chosenMode : (modes[0] ?? chosenMode);
  const isRemote = mode === "distance";
  const location = isRemote ? link : address;

  function clearError(field: keyof FormErrors) {
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate(title, location, description, mode);
    setErrors(found);
    setFailure("");
    if (Object.keys(found).length > 0) return;

    setIsSending(true);
    try {
      await proposeMission({
        talent_id: talent.id,
        skill_id: skillId,
        title,
        description,
        work_mode: mode,
        location_or_link: location,
        mission_date: slot.date,
        start_time: slot.start,
        end_time: slot.end,
      });
      showToast(`Proposition envoyée à ${talent.first_name}`);
      await navigate("/client/reservations");
    } catch (error) {
      setFailure(errorMessage(error));
      setIsSending(false);
    }
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <Card>
        <form noValidate onSubmit={(event) => void handleSubmit(event)} className="grid gap-[18px]">
          <Input
            label="Titre de la mission"
            placeholder="Service du brunch"
            maxLength={120}
            value={title}
            error={errors.title}
            onChange={(event) => {
              setTitle(event.target.value);
              clearError("title");
            }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Compétence"
              value={skillId}
              onChange={(event) => setSkillId(event.target.value)}
            >
              {talent.skills.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
            <Select
              label="Mode"
              value={mode}
              onChange={(event) => setChosenMode(event.target.value as WorkMode)}
            >
              {modes.map((item) => (
                <option key={item} value={item}>
                  {MODE_LABELS[item]}
                </option>
              ))}
            </Select>
          </div>
          <Input
            label={isRemote ? "Lien de la réunion" : "Lieu"}
            placeholder={isRemote ? "https://" : "12, rue des Orangers"}
            maxLength={500}
            value={location}
            error={errors.location}
            onChange={(event) => {
              (isRemote ? setLink : setAddress)(event.target.value);
              clearError("location");
            }}
          />
          <TextArea
            label="Description courte"
            placeholder="Tâches, tenue, consignes d’arrivée…"
            maxLength={1000}
            value={description}
            error={errors.description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearError("description");
            }}
          />
          {failure && (
            <p role="alert" className="text-danger-ink">
              {failure}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={isSending || !skill}>
              {isSending ? "Envoi…" : "Envoyer la proposition"}
            </Button>
            <ButtonLink variant="outline" to={{ pathname: "/client/recherche", search }}>
              Abandonner
            </ButtonLink>
          </div>
        </form>
      </Card>
      <Summary talent={talent} slot={slot} hourlyRate={skill?.hourly_rate ?? null} />
    </div>
  );
}

interface SummaryProps {
  talent: TalentProfile;
  slot: Slot;
  hourlyRate: number | null;
}

function Summary({ talent, slot, hourlyRate }: SummaryProps) {
  const name = `${talent.first_name} ${talent.last_name}`;
  const hours = hoursBetween(slot.start, slot.end);
  return (
    <Card tone="cream" className="grid gap-[18px] rounded-3xl" aria-label="Récapitulatif">
      <div className="flex items-center gap-3">
        <Avatar name={name} picture={talent.profile_picture} className="size-14 text-lg" />
        <div>
          <h2 className="font-bold">{name}</h2>
          <p className="text-muted">
            {talent.reliability.score === null
              ? "Nouveau sur Waggle"
              : `Fiabilité ${formatScore(talent.reliability.score)}/5`}
          </p>
        </div>
      </div>
      <dl>
        <KeyValue label="Date">
          <span className="inline-block first-letter:uppercase">{formatLongDate(slot.date)}</span>
        </KeyValue>
        <KeyValue label="Horaire">{formatTimeRange(slot.start, slot.end)}</KeyValue>
        <KeyValue label="Durée">{formatDuration(hours)}</KeyValue>
        <KeyValue label="Tarif">
          {hourlyRate === null ? "Non indiqué" : `${formatDirhams(hourlyRate)}/h`}
        </KeyValue>
      </dl>
      {hourlyRate !== null && (
        <div className="relative -mx-[18px] border-t-2 border-dashed border-ink/20 px-[18px] pt-5 sm:-mx-6 sm:px-6">
          {/* Encoches du ticket */}
          <i className="absolute -top-3 -left-3 size-6 rounded-full bg-canvas" />
          <i className="absolute -top-3 -right-3 size-6 rounded-full bg-canvas" />
          <p className="text-muted">Montant estimé</p>
          <p className="text-[44px] leading-none font-extrabold tracking-tight">
            {formatDirhams(hours * hourlyRate)}
          </p>
        </div>
      )}
      <p className="text-[13px] text-muted">Le règlement se fait directement avec le talent.</p>
    </Card>
  );
}
