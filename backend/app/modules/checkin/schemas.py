import enum
from typing import Annotated

from pydantic import BaseModel, StringConstraints


class ScanStep(str, enum.Enum):
    START = "debut"
    END = "fin"


class ScanRequest(BaseModel):
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)]
    # Étape voulue par le client : un double scan ne termine pas la mission par erreur.
    step: ScanStep
