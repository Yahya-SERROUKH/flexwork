import hmac
import uuid

from fastapi import BackgroundTasks
from sqlalchemy.orm import Session

from app.modules.checkin import rules
from app.modules.checkin.schemas import ScanRequest, ScanStep
from app.modules.clients.models import ClientProfile
from app.modules.missions.models import Mission
from app.modules.missions.schemas import MissionOut
from app.modules.missions.service import describe_mission, get_mission_or_404
from app.modules.notifications.service import notify
from app.modules.talents.service import refresh_reliability
from app.shared.enums import MissionMode, MissionStatus
from app.shared.exceptions import ConflictError, InvalidRequestError
from app.shared.time import format_hour, utc_now


def scan(
    session: Session,
    client: ClientProfile,
    mission_id: uuid.UUID,
    payload: ScanRequest,
    background: BackgroundTasks,
) -> MissionOut:
    """Valide le début ou la fin d'une mission avec le QR code présenté par le talent."""
    mission = get_mission_or_404(session, client, mission_id, lock=True)
    if mission.work_mode != MissionMode.ONSITE:
        raise ConflictError("Une mission à distance se valide avec un code PIN.")

    if payload.step == ScanStep.START:
        _ensure_can_start(mission)
    elif mission.status != MissionStatus.IN_PROGRESS:
        raise ConflictError("Validez d’abord le début de la mission.")

    check_in = mission.check_in
    if check_in is None or not check_in.qr_token:
        raise ConflictError("Le QR code de cette mission n’a pas encore été généré.")
    if not rules.matches_token(payload.code, check_in.qr_token):
        raise InvalidRequestError("Ce QR code ne correspond pas à cette mission.")

    if payload.step == ScanStep.START:
        check_in.check_in_at = utc_now()
        mission.status = MissionStatus.IN_PROGRESS
    else:
        check_in.check_out_at = utc_now()
        mission.status = MissionStatus.COMPLETED
        _invite_to_review(session, client, mission, background)
    refresh_reliability(session, mission.assigned_talent)
    session.commit()
    return describe_mission(mission)


def scan_pin(
    session: Session,
    client: ClientProfile,
    mission_id: uuid.UUID,
    payload: ScanRequest,
    background: BackgroundTasks,
) -> MissionOut:
    mission = get_mission_or_404(session, client, mission_id, lock=True)
    if mission.work_mode != MissionMode.REMOTE:
        raise ConflictError("Une mission sur place se valide avec le QR code.")
    if payload.step == ScanStep.START:
        _ensure_can_start(mission)
        expected = mission.check_in.pin_code_in if mission.check_in else None
    else:
        if mission.status != MissionStatus.IN_PROGRESS:
            raise ConflictError("Validez d’abord le début de la mission.")
        expected = mission.check_in.pin_code_out if mission.check_in else None
    if not expected or not hmac.compare_digest(payload.code, expected):
        raise InvalidRequestError("Ce code PIN ne correspond pas à cette mission.")
    if payload.step == ScanStep.START:
        mission.check_in.check_in_at = utc_now()
        mission.status = MissionStatus.IN_PROGRESS
    else:
        mission.check_in.check_out_at = utc_now()
        mission.status = MissionStatus.COMPLETED
        _invite_to_review(session, client, mission, background)
    refresh_reliability(session, mission.assigned_talent)
    session.commit()
    return describe_mission(mission)


def _ensure_can_start(mission: Mission) -> None:
    if mission.status == MissionStatus.IN_PROGRESS:
        raise ConflictError("Le début de cette mission est déjà validé.")
    if mission.status != MissionStatus.ASSIGNED:
        raise ConflictError("Seule une mission acceptée peut commencer.")
    if not rules.is_check_in_open(mission, utc_now()):
        raise ConflictError(
            f"Le début se valide le {mission.mission_date:%d/%m/%Y}, "
            f"de 30 minutes avant {format_hour(mission.start_time)} "
            f"jusqu’à {format_hour(mission.end_time)}."
        )


def _invite_to_review(
    session: Session, client: ClientProfile, mission: Mission, background: BackgroundTasks
) -> None:
    for recipient in (client.user, mission.assigned_talent.user):
        notify(
            session,
            background,
            recipient=recipient,
            mission=mission,
            kind="invitation_avis",
            title=f"Mission terminée : {mission.title}",
            message="La fin est validée. Vous pouvez maintenant laisser un avis.",
        )
