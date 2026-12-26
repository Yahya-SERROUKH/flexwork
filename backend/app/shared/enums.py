import enum


class UserRole(str, enum.Enum):
    TALENT = "talent"
    CLIENT = "client"
    ADMIN = "admin"


class SkillLevel(str, enum.Enum):
    BEGINNER = "debutant"
    INTERMEDIATE = "intermediaire"
    EXPERT = "expert"


class MissionStatus(str, enum.Enum):
    # OPEN : mission publiée sans talent choisi (Flash).
    # PROPOSED : proposition directe envoyée à un talent, en attente de réponse.
    # ASSIGNED : mission acceptée par le talent.
    OPEN = "ouverte"
    PROPOSED = "proposee"
    ASSIGNED = "attribuee"
    IN_PROGRESS = "en_cours"
    COMPLETED = "terminee"
    REFUSED = "refusee"
    CANCELLED = "annulee"


class MissionMode(str, enum.Enum):
    ONSITE = "presentiel"
    REMOTE = "distance"


class CancellationKind(str, enum.Enum):
    CLIENT = "client"
    TALENT = "talent"
    TALENT_ABSENCE = "absence_talent"


class TalentWorkMode(str, enum.Enum):
    """Valeurs de talent_skills.work_mode."""

    ONSITE = "presentiel"
    REMOTE = "distance"
    BOTH = "les_deux"


class BadgeStatus(str, enum.Enum):
    """Valeurs de verification_badges.status."""

    PENDING = "en_attente"
    APPROVED = "valide"
    REJECTED = "refuse"


class ApplicationStatus(str, enum.Enum):
    SENT = "envoyee"
    SELECTED = "retenue"
    NOT_SELECTED = "non_retenue"
    WITHDRAWN = "retiree"


class JobShareStatus(str, enum.Enum):
    PENDING = "en_attente"
    ACTIVE = "actif"
    REFUSED = "refuse"
