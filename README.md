# FlexWork

> 📘 **Équipe** : démarrage, routes API, commandes et dépannage sont dans **[AUTHENTIFICATION.md](AUTHENTIFICATION.md)**.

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

## Base de données
Le schéma est géré avec SQLAlchemy 2.0 et Alembic (dossier `backend/alembic`).

- Au démarrage, Docker Compose applique `alembic upgrade head`.
- Créer une migration : `docker compose exec backend alembic revision --autogenerate -m "message"`
- Appliquer : `docker compose exec backend alembic upgrade head`
- Annuler la dernière : `docker compose exec backend alembic downgrade -1`

## Règles d'équipe
- Une branche par tâche (`feat/...`, `fix/...`) depuis `develop`, puis Pull Request vers `develop`.
- `main` reçoit uniquement des versions stables.
- Ne jamais committer `.env`. Toute nouvelle variable est ajoutée à `.env.example`.
- Après clonage : `pip install pre-commit`, `python -m pre_commit install`, puis `npm install` dans `frontend/`.
- Dépendance Python : l'ajouter dans `backend/requirements.txt`, puis `docker compose up --build`.
- Dépendance npm : `docker compose run --rm frontend npm install <paquet>`, puis `docker compose up --build -V`.
### Connexion par e-mail

Après le mot de passe, Waggle envoie un code à six chiffres. La session est ouverte après confirmation du code. Configurez le relais dans le fichier local `.env` avec les variables `SMTP_*` de [.env.example](.env.example), puis redémarrez le backend. Utilisez le port 587 pour STARTTLS, ou le port 465 avec `SMTP_IMPLICIT_TLS=true`. Renseignez une adresse d’expédition autorisée par le fournisseur. En production, fournissez également une clé `JWT_SECRET_KEY` aléatoire et persistante, utilisez HTTPS et activez `COOKIE_SECURE=true`. Appliquez les migrations avec `alembic upgrade head` depuis le backend.

## Qualité de code (Lint & Pre-commit)
Les hooks (`ruff-check`, `ruff-format`, `oxlint`) s'exécutent automatiquement à chaque `git commit` sur les fichiers modifiés.

- Si un commit échoue parce qu'un fichier a été auto-formaté : refaire `git add -A` puis relancer `git commit`.
- Vérifier tout le dépôt manuellement (si besoin) : `python -m pre_commit run --all-files`.
- **Éviter les commits bloqués (recommandé)** : installer dans **VS Code** les extensions **Ruff** (`charliermarsh.ruff`) pour le backend et **Oxc** (`oxc.oxc-vscode`) pour le frontend, et activer **Format On Save**.
