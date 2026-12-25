# FlexWork

## Lancer l'environnement local
1. Copier `.env.example` vers `.env`
2. Lancer : `docker compose up --build`

- Frontend : http://localhost:5173
- Backend API (Swagger) : http://localhost:8000/docs
- PostgreSQL : localhost:5432

## Base de donnees

Le schema est gere avec SQLAlchemy 2.0 et Alembic.

- Au demarrage, Docker Compose applique automatiquement `alembic upgrade head`.
- Pour appliquer manuellement les migrations depuis le dossier `backend` :

```bash
alembic upgrade head
```

- Pour revenir a la base precedente :

```bash
alembic downgrade -1
```
