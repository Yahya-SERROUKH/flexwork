import uuid

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.clients.models import ClientProfile
from app.modules.missions.models import Mission
from app.modules.missions.schemas import MissionOut
from app.modules.missions.service import describe_mission, get_mission_or_404
from app.modules.notifications.service import notify
from app.modules.reviews.models import Review
from app.modules.reviews.schemas import ReviewCreate, TalentReviewCreate
from app.modules.talents.models import TalentProfile
from app.modules.talents.service import refresh_reliability
from app.shared.enums import MissionStatus
from app.shared.exceptions import ConflictError
from app.shared.time import utc_now


def review_talent(
    session: Session,
    client: ClientProfile,
    mission_id: uuid.UUID,
    payload: ReviewCreate,
    background: BackgroundTasks,
) -> MissionOut:
    """Avis du client sur le talent, une seule fois par mission terminée."""
    mission = get_mission_or_404(session, client, mission_id, lock=True)
    if mission.status != MissionStatus.COMPLETED:
        raise ConflictError("Vous pourrez laisser un avis quand la mission sera terminée.")
    if any(review.author_id == client.user_id for review in mission.reviews):
        raise ConflictError("Vous avez déjà laissé un avis sur cette mission.")

    talent = mission.assigned_talent
    mission.reviews.append(
        Review(
            author_id=client.user_id,
            target_id=talent.user_id,
            rating=payload.rating,
            punctuality=payload.punctuality.value,
            comment=payload.comment or None,
            created_at=utc_now(),
        )
    )
    refresh_reliability(session, talent)
    notify(
        session,
        background,
        recipient=talent.user,
        mission=mission,
        kind="avis_recu",
        title=f"Nouvel avis : {mission.title}",
        message=f"{client.company_name or client.user.first_name} "
        f"vous a donné la note de {payload.rating}/5.",
    )
    session.commit()
    return describe_mission(mission)


def review_client(
    session: Session,
    talent: TalentProfile,
    mission_id: uuid.UUID,
    payload: TalentReviewCreate,
    background: BackgroundTasks,
) -> dict:
    mission = session.scalar(
        select(Mission)
        .where(Mission.id == mission_id, Mission.assigned_talent_id == talent.id)
        .with_for_update()
    )
    if mission is None or mission.status != MissionStatus.COMPLETED:
        raise ConflictError("Vous pourrez évaluer le client après la fin de la mission.")
    if any(review.author_id == talent.user_id for review in mission.reviews):
        raise ConflictError("Vous avez déjà évalué ce client pour cette mission.")
    review = Review(
        author_id=talent.user_id,
        target_id=mission.client.user_id,
        rating=payload.rating,
        punctuality=None,
        comment=payload.comment or None,
        created_at=utc_now(),
    )
    mission.reviews.append(review)
    notify(
        session,
        background,
        recipient=mission.client.user,
        mission=mission,
        kind="avis_talent_recu",
        title=f"Avis reçu : {mission.title}",
        message=f"{talent.user.first_name} a publié un avis sur votre établissement.",
    )
    session.commit()
    return {"mission_id": str(mission.id), "rating": payload.rating}
