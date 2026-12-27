"""Charge tous les modèles, pour que SQLAlchemy résolve leurs relations."""

from app.modules.admin.models import Report
from app.modules.availability.models import TimeSlot
from app.modules.checkin.models import CheckIn
from app.modules.clients.models import ClientProfile, Favorite
from app.modules.jobshare.models import JobSharePair
from app.modules.missions.models import Application, Mission, MissionSkill
from app.modules.notifications.models import Notification
from app.modules.reviews.models import Review
from app.modules.talents.models import Skill, TalentProfile, TalentSkill
from app.modules.users.models import User, VerificationBadge
