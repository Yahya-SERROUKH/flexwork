# FlexWork

## Lancer l'environnement local
1. Copier `.env.example` vers `.env`
2. Lancer : `docker compose up --build`

- Frontend : http://localhost:5173
- Backend API (Swagger) : http://localhost:8000/docs
- Santé de l'API : http://localhost:8000/health
- PostgreSQL : localhost:5432

## Versions communes
Python 3.12, Node 24, PostgreSQL 16, SQLAlchemy 2.0, React 19, Vite 8, TypeScript 7, Tailwind 4.

## Architecture : monolithe modulaire
Modules : auth, talents, clients, missions, matching, candidatures, pointage, evaluations, binomes, notifications, admin.

- Backend : `backend/app/modules/<module>/` (`router.py`, `models.py`, `schemas.py`, `service.py`)
- Frontend : `frontend/src/features/<module>/`, code commun dans `frontend/src/shared/`

## Règles d'équipe
- Une branche par tâche (`feat/...`, `fix/...`) depuis `develop`, puis Pull Request vers `develop`.
- `main` reçoit uniquement des versions stables.
- Ne jamais committer `.env`. Toute nouvelle variable est ajoutée à `.env.example`.
- Dépendance Python : l'ajouter dans `backend/requirements.txt`, puis `docker compose up --build`.
- Dépendance npm : `docker compose run --rm frontend npm install <paquet>`, puis `docker compose up --build -V`.
- Migration : `docker compose exec backend alembic revision --autogenerate -m "message"`, puis `docker compose exec backend alembic upgrade head`.

### Connexion par e-mail

Après le mot de passe, Waggle envoie un code à six chiffres. La session est ouverte après confirmation du code. Configurez le relais dans le fichier local `.env` avec les variables `SMTP_*` de [.env.example](.env.example), puis redémarrez le backend. Utilisez le port 587 pour STARTTLS, ou le port 465 avec `SMTP_IMPLICIT_TLS=true`. Renseignez une adresse d’expédition autorisée par le fournisseur. En production, fournissez également une clé `JWT_SECRET_KEY` aléatoire et persistante, utilisez HTTPS et activez `COOKIE_SECURE=true`. Appliquez les migrations avec `alembic upgrade head` depuis le backend.
