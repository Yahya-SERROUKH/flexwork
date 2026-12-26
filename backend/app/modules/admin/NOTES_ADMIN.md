# Notes du module admin

Journal des décisions, des hypothèses et des besoins hors périmètre.

## Changements demandés hors du module

### 1. `backend/app/main.py` : brancher le module admin (demandé à Yahya)

Sans ce changement, les routes `/admin/...` ne répondent pas dans l'application.

Avec les autres imports, en haut du fichier :

```python
from app.modules.admin import models as admin_models  # noqa: F401
from app.modules.admin.router import router as admin_router
from app.modules.availability import models as availability_models  # noqa: F401
from app.modules.checkin import models as checkin_models  # noqa: F401
from app.modules.clients import models as clients_models  # noqa: F401
from app.modules.jobshare import models as jobshare_models  # noqa: F401
from app.modules.missions import models as missions_models  # noqa: F401
from app.modules.notifications import models as notifications_models  # noqa: F401
from app.modules.reviews import models as reviews_models  # noqa: F401
from app.modules.talents import models as talents_models  # noqa: F401
from app.modules.users import models as users_models  # noqa: F401
```

Après `app.add_middleware(...)` :

```python
app.include_router(admin_router)
```

Pourquoi importer tous les modèles : ils se référencent par leur nom (`User` cite
`ClientProfile`, par exemple). S'il en manque un, SQLAlchemy échoue à la première requête.

### 2. Autres modules : utiliser la table `zones`

`talent_profiles.zone`, `client_profiles.zone` et `missions.zone` sont des textes libres.
Plus tard, ces modules devront utiliser la table `zones` (par exemple avec une clé `zone_id`),
sinon « Casablanca » et « casa » restent deux zones différentes pour le matching.
À décider en équipe. Le module admin ne modifie pas ces colonnes.

## Décisions

- **Zones** : une zone est désactivée (`is_active = false`), jamais supprimée. Son nom est
  unique sans tenir compte des majuscules.
- **Journal** : `admin_action_logs` enregistre qui, quoi, quand et sur quelle cible. Il n'a
  aucune colonne de texte libre, pour ne pas y écrire de donnée personnelle (loi 09-08).
- **Migration `20261226_0003`** : elle vérifie si les tables existent, car `0001_initial` crée
  toutes les tables des modèles actuels sur une base neuve.
- **Tests** : `tests/admin/` utilise SQLite en mémoire, car la CI n'a pas de PostgreSQL.
