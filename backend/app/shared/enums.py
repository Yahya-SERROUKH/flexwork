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
    OPEN = "ouverte"
    ASSIGNED = "attribuee"
    IN_PROGRESS = "en_cours"
    COMPLETED = "terminee"
    CANCELLED = "annulee"


class MissionMode(str, enum.Enum):
    ONSITE = "presentiel"
    REMOTE = "distance"


class ApplicationStatus(str, enum.Enum):
    SENT = "envoyee"
    SELECTED = "retenue"
    NOT_SELECTED = "non_retenue"
    WITHDRAWN = "retiree"


class JobShareStatus(str, enum.Enum):
    PENDING = "en_attente"
    ACTIVE = "actif"
    REFUSED = "refuse"
