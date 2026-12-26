# Guide authentification & démarrage — Waggle (FlexWork)

> Pour les membres de l’équipe : démarrage, configuration, routes API,
> commandes utiles, compte admin / 2FA, et dépannage.
> En cas de doute, le code fait foi (Swagger : `http://localhost:8000/docs`).

---

## 1. Vue d’ensemble

**Waggle** (ancien nom FlexWork) = plateforme web de missions à temps partiel
pilotée par l’emploi du temps : un client publie un besoin daté, le système
affiche uniquement les talents **100 % disponibles** sur ce créneau.

**Stack** : React 19 + TypeScript + Vite + Tailwind 4 (frontend) ·
FastAPI + SQLAlchemy 2.0 (backend) · PostgreSQL 16 + Alembic (base) ·
JWT + Argon2id (auth) · Docker Compose + GitHub Actions (CI).

**Architecture** (monolithe modulaire) :

```text
backend/app/
  main.py            # point d’entrée FastAPI (enregistre les routeurs)
  core/              # config (.env), database (engine/session)
  shared/            # enums communs, mixins (id UUID, timestamps)
  models/            # SUPPRIMÉ : les modèles vivent dans chaque module
  modules/
    auth/            # inscription, login, codes e-mail, 2FA TOTP admin
    users/           # User, VerificationBadge, LoginChallenge
    talents/         # TalentProfile, TalentSkill, Skill
    clients/         # ClientProfile, Favorite
    missions/        # Mission, Application, MissionSkill
    availability/    # TimeSlot (créneaux hebdomadaires)
    checkin/ jobshare/ reviews/ notifications/ admin/   # squelettes
frontend/src/
  features/<module>/ # routes.tsx chargé automatiquement par App.tsx
  features/auth/     # pages auth + landing (LandingPage.tsx)
```

> ⚠️ Import des modèles : **jamais** `app.models.entities` (supprimé).
> Ex. `from app.modules.users.models import User`,
> `from app.shared.enums import UserRole`.

---

## 2. Démarrage rapide (Docker)

**Prérequis** : Git + Docker (Engine/Desktop). Sur Linux, après installation,
ajoute ton utilisateur au groupe docker puis **déconnecte-toi/reconnecte-toi** :

```bash
sudo usermod -aG docker $USER   # une seule fois
```

**Lancer le projet** :

```bash
git clone https://github.com/Yahya-Serr/flexwork.git
cd flexwork
cp .env.example .env            # puis remplis les secrets (voir §3)
docker compose up -d --build    # images + conteneurs
```

| Service    | Adresse                              | Rôle                                  |
|------------|--------------------------------------|---------------------------------------|
| Frontend   | `http://localhost:5173`              | Site Waggle                           |
| Backend    | `http://localhost:8000/docs`         | API + Swagger                         |
| PostgreSQL | `localhost:5432`                     | Base `flexwork_db` (conteneur `flexwork-db`) |
| Mailpit    | `http://localhost:8025` (optionnel)  | Boîte mail locale de test (profil `mail-test`) |

Au démarrage, le backend exécute automatiquement `alembic upgrade head`.

**Arrêter / relancer** :

```bash
docker compose ps               # état des conteneurs
docker compose logs -f backend  # logs en direct (Ctrl+C pour sortir)
docker compose down             # tout arrêter
docker compose down -v          # arrêter + SUPPRIMER les données (base vierge)
```

> Le frontend lit `VITE_API_URL` depuis `frontend/.env.local` (copie-le depuis
> le `.env` racine si besoin : `http://localhost:8000`). Après changement,
> redémarre le frontend : `docker compose up -d --force-recreate frontend`.

---

## 3. Variables d’environnement (`.env`, jamais commité)

Copie `.env.example` vers `.env` puis remplis :

| Variable | Exemple local | Notes |
|---|---|---|
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` / `POSTGRES_PORT` | `flexwork` / … / `flexwork_db` / `5432` | Base Docker |
| `DATABASE_URL` | `postgresql+psycopg://flexwork:…@db:5432/flexwork_db` | `@db` = nom du service Docker (garder tel quel en Docker) |
| `JWT_SECRET_KEY` | *(aléatoire, ≥ 32 caractères)* | **Stable et persistante** : la changer = toutes les sessions invalidées. Si elle vaut une valeur de test connue, le code en régénère une au démarrage |
| `JWT_EXPIRE_MINUTES` | `60` | Durée du cookie de session |
| `COOKIE_SECURE` | `false` (local) / **`true` (prod HTTPS)** | `true` exige HTTPS |
| `CORS_ORIGINS` | `http://localhost:5173` | Origine(s) du frontend, séparées par virgules |
| `VITE_API_URL` | `http://localhost:8000` | URL de l’API vue par le navigateur |
| `SMTP_HOST` / `SMTP_PORT` | voir §8 | `mailpit:1025` en local, ou vrai relais (Gmail/Brevo) `587` |
| `SMTP_SENDER` / `SMTP_USERNAME` / `SMTP_PASSWORD` | — | Expéditeur « Waggle » + identifiants du relais |
| `SMTP_IMPLICIT_TLS` | `false` | `true` seulement pour le port 465 (TLS implicite) |
| `SMTP_ALLOW_PLAINTEXT` | `true` uniquement pour Mailpit local | Sinon STARTTLS obligatoire |
| `SIGNUP_NOTIFY_EMAIL` | *(vide = désactivé)* | Reçoit une copie à chaque nouvelle inscription |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `bendidikaoutar05@gmail.com` / … | Compte admin bootstrap (§6) |
| `ADMIN_EXTRA_EMAILS` | *(vide)* | Comptes existants à promouvoir admins, séparés par virgules |

Règle d’équipe : **toute nouvelle variable va dans `.env.example` ET dans `.env` local**, jamais de secret commité.

---

## 4. Authentification — comment ça marche

### 4.1 Rôles et règles générales

- Rôles : `talent`, `client`, `admin`. **Un e-mail = un seul compte = un seul rôle**
  (colonne `users.email` unique). Inscrire un e-mail déjà utilisé → **409**.
- Mot de passe : **10 caractères minimum**, haché **Argon2id**, jamais renvoyé ni logué.
- Session : JWT signé HS256 (`sub`, `role`, `email_step`, `exp`) dans un cookie
  **`access_token` HttpOnly + SameSite=Lax**, 60 min par défaut. Pas de token en `localStorage`.
- Chaque route protégée vérifie le cookie **et** le rôle (`require_roles(...)`) → **401** si absent/invalide, **403** si rôle insuffisant ou compte suspendu.

### 4.2 Talent / Client : mot de passe + code e-mail (à CHAQUE connexion)

```text
POST /auth/login {email, password}
  → 202 { challenge_id }                     (aucun cookie encore)
POST /auth/login/verify {challenge_id, code}   (code à 6 chiffres reçu par e-mail)
  → 200 + cookie access_token (HttpOnly)
  → mauvais code : 401 (5 essais max) · code expiré après 10 min · 60 s entre deux envois (429)
```

### 4.3 Admin : mot de passe + Google Authenticator (TOTP), sans e-mail

```text
POST /auth/login {email, password}            (compte admin uniquement)
  → 202 { mfa_token, totp_enrolled, totp_setup? }   (aucun cookie)
  1er login (totp_enrolled=false) :
      totp_setup = { secret, provisioning_uri, qr_code_data_uri }
      → scanner le QR dans Google Authenticator
  POST /auth/mfa/totp/activate {mfa_token, code}   → 200 + cookie + backup_codes (8, affichés une fois)
  Logins suivants :
  POST /auth/mfa/totp/verify {mfa_token, code}     → 200 + cookie
      (code TOTP à 6 chiffres, anti-rejeu, ou un code de secours à usage unique)
```

Le `mfa_token` (5 min) n’est **jamais** une session : il est rejeté par `/auth/me`.
Le secret TOTP est **chiffré** en base (clé dérivée de `JWT_SECRET_KEY`) ;
les codes de secours sont hachés Argon2. Voir `backend/app/modules/auth/totp.py`.

---

## 5. Routes API (implémentées)

Base : `http://localhost:8000`. Swagger interactif : `/docs`.

### Santé
| Méthode | Route | Auth | Description |
|---|---|---|---|
| GET | `/` | — | Nom + statut |
| GET | `/health` | — | Santé API |

### Auth (`/auth`)
| Méthode | Route | Auth | Corps → Réponse |
|---|---|---|---|
| POST | `/auth/register` | — | `{first_name, last_name, email, password (≥10), phone_number, role: "talent"\|"client", consent_accepted: true, company_name?, sector?, address?, zone?}` → **201** `{message, user}` · 409 e-mail déjà utilisé · 422 validation. Pour `client`, les 4 champs profil sont **obligatoires**. `admin` est **refusé** (422). |
| POST | `/auth/login` | — | `{email, password}` → voir §4.2 / §4.3 · 401 « Identifiants incorrects » · 403 compte suspendu · 429 trop d’envois de code |
| POST | `/auth/login/verify` | — | `{challenge_id, code}` → 200 + cookie |
| POST | `/auth/mfa/totp/activate` | mfa_token | `{mfa_token, code}` → 200 AuthResponse + `backup_codes` + cookie (1er login admin) |
| POST | `/auth/mfa/totp/verify` | mfa_token | `{mfa_token, code \| code de secours}` → 200 + cookie |
| POST | `/auth/logout` | cookie | Efface le cookie |
| GET | `/auth/me` | cookie | `{id, first_name, last_name, email, role, is_active, totp_enabled, created_at}` |

### Talents / disponibilités (`/talents`)
Créneau (`Availability`) : `{day_of_week: 0-6 (0=lundi), start_time: "09:00", end_time: "17:00", category: "Accueil", hourly_rate: 45}`.
Horaires locaux à la minute, `end > start`, pas de chevauchement avec ses autres créneaux (**409**).

| Méthode | Route | Auth | Description |
|---|---|---|---|
| GET | `/talents/availability` | — | Agenda public : créneaux libres (talents actifs, non en pause, sans mission) |
| GET | `/talents/me/availability` | Talent | Mes créneaux |
| POST | `/talents/me/availability` | Talent | Créer un créneau → **201** |
| PUT | `/talents/me/availability/{slot_id}` | Talent (propriétaire) | Modifier |
| DELETE | `/talents/me/availability/{slot_id}` | Talent (propriétaire) | Supprimer → **204** |

### Missions (`/missions`)
Création (`MissionInput`) : `{title, description, zone, scheduled_date: "2026-12-30", start_time: "09:15", end_time: "11:45", hourly_rate: 50}` → `estimated_amount` calculé automatiquement.

| Méthode | Route | Auth | Description |
|---|---|---|---|
| POST | `/missions` | Client | Publier une mission (date passée → 422) → **201** `{id}` |
| GET | `/missions` | Client ou Talent | Client : ses missions (+ candidats) · Talent : missions ouvertes à venir (+ `applied`) |
| POST | `/missions/{id}/applications` | Talent | Postuler → **201** · 409 si déjà postulé ou mission fermée |

### Exemples rapides (curl)

```bash
# Inscription talent
curl -X POST http://localhost:8000/auth/register -H 'Content-Type: application/json' -d '{
  "first_name": "Salma", "last_name": "Benali", "email": "salma@exemple.ma",
  "password": "motdepasse10", "phone_number": "+212612345678",
  "role": "talent", "consent_accepted": true}'

# Connexion talent (étape 1)
curl -c cookies.txt -X POST http://localhost:8000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email": "salma@exemple.ma", "password": "motdepasse10"}'
# → lire le code dans Mailpit (http://localhost:8025) ou dans la vraie boîte (SMTP réel)

# Étape 2 : vérification du code (cookie HttpOnly posé dans cookies.txt)
curl -b cookies.txt -X POST http://localhost:8000/auth/login/verify \
  -H 'Content-Type: application/json' \
  -d '{"challenge_id": "<challenge_id>", "code": "123456"}'
```

### Routes frontend (`frontend/src/`)
| Route | Écran |
|---|---|
| `/` | Landing page (agenda interactif branché sur `GET /talents/availability`) |
| `/auth/connexion` | Connexion classique (+ code e-mail / TOTP selon le rôle) |
| `/auth/inscription` | Inscription (`?role=client` pour l’onglet Client) |
| `/auth/admin` | Petite page de connexion admin dédiée |
| `/auth/espace` | Espace connecté (`WorkPanel` selon rôle : créneaux Talent / missions Client) |
| `/missions`, `/candidatures`, `/clients`, `/talents` | Redirections vers l’espace (`#missions`, `#publier`, `#disponibilites`) |
| `/admin`, `/binomes`, `/evaluations`, `/matching`, `/notifications`, `/pointage` | Placeholders (à implémenter) |

---

## 6. Compte administrateur (unique au départ, extensible)

Création / promotion, **jamais via l’inscription publique** :

```bash
# Crée l'admin depuis ADMIN_EMAIL / ADMIN_PASSWORD (.env) — idempotent
docker compose exec backend python -m app.cli.create_admin

# Met à jour son mot de passe (sinon l'ancien est conservé)
docker compose exec backend python -m app.cli.create_admin --reset-password

# Promouvoir un compte EXISTANT (ex. un ami déjà inscrit)
docker compose exec backend python -m app.cli.create_admin --promote ami@exemple.ma

# Ou en une fois via .env : ADMIN_EXTRA_EMAILS=ami1@mail.com,ami2@mail.com
# puis relancer create_admin (les comptes inexistants sont ignorés avec un avertissement)
```

À sa **première** connexion (voir §4.3), l’admin active Google Authenticator
et sauvegarde ses codes de secours. Pour ajouter un admin **sans** base Docker piratée :
inscrire le compte en Talent/Client normalement, puis `--promote`.

---

## 7. Base de données

- PostgreSQL 16, base `flexwork_db`, utilisateur `flexwork` (voir `.env`).
- **17 tables** + `alembic_version` : `users`, `login_challenges`,
  `talent_profiles`, `talent_skills`, `skills`, `client_profiles`, `favorites`,
  `time_slots`, `missions`, `mission_skills`, `applications`, `check_in_out`,
  `reviews`, `notifications`, `verification_badges`, `reports`, `jobshare_pairs`.
- Migrations (ordre) : `0001_initial` → `6343be37e302` → `20261225_0002` →
  `0003_schedule` → `0004_login_challenges` → `0005_admin_totp` (head).

```bash
# Voir les tables / données
docker compose exec db psql -U flexwork -d flexwork_db
#   \dt                          liste des tables
#   SELECT email, role FROM users;
#   \q                           quitter

# Migrations
docker compose exec backend alembic current
docker compose exec backend alembic upgrade head
docker compose exec backend alembic downgrade -1
docker compose exec backend alembic revision --autogenerate -m "mon changement"
```

**Vider les données** :

```bash
# Uniquement les comptes de démo + un compte perso (structure et admin conservés)
docker compose exec db psql -U flexwork -d flexwork_db \
  -c "DELETE FROM users WHERE email LIKE '%@waggle-demo.ma' OR email='bendidi.kaoutar@etu.uae.ac.ma';"

# Tout vider en gardant les tables
docker compose exec db psql -U flexwork -d flexwork_db \
  -c "TRUNCATE TABLE users RESTART IDENTITY CASCADE;"
docker compose exec backend python -m app.cli.create_admin   # recréer l'admin

# Reset TOTAL (supprime le volume PostgreSQL — irréversible)
docker compose down -v && docker compose up -d --build
```

> Les comptes `*@waggle-demo.ma` ne sont que des **données locales** créées à la main
> via l’API sur les machines de dev — ils n’existent pas dans le code. Pour les recréer :
> inscription normale (§5) téléphone `+212612345678`, mot de passe de démo au choix (≥ 10 car.),
> puis création de créneaux via `POST /talents/me/availability`.

---

## 8. E-mails : Mailpit (local) ou vrai SMTP (Gmail / Brevo)

Par défaut, `SMTP_HOST=mailpit` + profil `mail-test` : **aucun vrai e-mail ne part**,
tout est capturé sur `http://localhost:8025` (idéal en dev/démo).

```bash
docker compose --profile mail-test up -d mailpit   # SMTP 127.0.0.1:1025, UI :8025
```

Pour envoyer de **vrais** e-mails (recommandé pour tester en conditions réelles) :

**Option A — Gmail** (`smtp.gmail.com:587`, STARTTLS) :
`SMTP_SENDER` et `SMTP_USERNAME` = ton adresse Gmail,
`SMTP_PASSWORD` = **mot de passe d’application** généré sur
<https://myaccount.google.com/apppasswords> (**jamais** le mot de passe du compte).

**Option B — Brevo** (`smtp-relay.brevo.com:587`) : adresse expéditrice vérifiée +
clé SMTP du tableau de bord Brevo.

Dans les deux cas : `SMTP_IMPLICIT_TLS=false`, `SMTP_ALLOW_PLAINTEXT=false`,
puis `docker compose up -d --force-recreate backend`.

Codes de connexion Talents/Clients : 6 chiffres, valides **10 min**, **5 essais max**,
relance possible après **60 s** (sinon **429**). L’admin n’utilise pas l’e-mail (TOTP, §4.3).

---

## 9. Tests & qualité

```bash
# Backend
cd backend
../.venv/bin/python -m pip install -r requirements.txt   # ou via Docker
../.venv/bin/python -m pytest -v                        # 24 tests (auth, TOTP, missions, schéma)
ruff check . && ruff format --check .                   # lint + format (CI = ruff check)
bandit -r app -ll                                       # audit sécurité statique

# Frontend
cd frontend
npm ci            # ou npm install après ajout d'une dépendance (PUIS rebuild Docker !)
npx tsc --noEmit  # types (CI : npx tsc -b)
npm test          # vitest
npm run lint      # oxlint
npm run build
```

**Pre-commit** (une fois par machine) :
```bash
pip install pre-commit
python -m pre_commit install
```
Les hooks (`ruff-check`, `ruff-format`, `oxlint`) tournent à chaque commit.
Après un ajout de dépendance npm : **reconstruire l’image frontend**
(`docker compose up -d --build frontend`) sinon le conteneur garde ses anciennes
`node_modules` (volume anonyme) et Vite répond « Failed to resolve import … ».

**CI GitHub Actions** (`.github/workflows/ci.yml`) : sur push/PR vers `main`/`dev`/`develop`
→ Ruff, Bandit, pip-audit, Pytest, oxlint, tsc, build, Vitest, builds
Docker + scans Trivy (exit-code 0 = informatif). Sur ta branche `feat/*`, la CI ne se déclenche qu’à l’ouverture de la PR.

---

## 10. Git — règles d’équipe

- **Une branche par tâche** (`feat/...`, `fix/...`) depuis `develop`, PR vers `develop`.
- `main` = versions stables uniquement. `feat/auth` = auth end-to-end (+ landing, agenda, missions/talents branchés).
- **Ne jamais committer** `.env`, `.env.local`, ni de secret (vérifié par `git status` avant commit).
- Commits conventionnels : `feat(scope): description courte`.
- ⚠️ **Attention aux divergences** : `develop` a restructuré les modèles
  (`entities.py` supprimé → `modules/*/models.py` + `shared/`) et la branche
  `feat/admin` (Fatima) est construite dessus. Fusionner `feat/auth` dans `develop`
  exige de réaligner les imports et la chaîne de migrations (§1) — ne pas pousser
  à l’aveugle. Le dossier `documentation/` (CDC, rapports) est **non suivi** :
  décider en équipe s’il doit être versionné.

---

## 11. Dépannage (les classiques)

| Symptôme | Cause probable | Correction |
|---|---|---|
| `permission denied … docker.sock` | Utilisateur pas dans le groupe `docker` | `sudo usermod -aG docker $USER` puis **se déconnecter/reconnecter** ; en attendant `sudo docker …` |
| `docker compose ps` → « no configuration file » | Pas dans le dossier du projet | `cd ~/Projects/ENSA/flexwork` d’abord |
| `port is already allocated` (5173/8000) | Ancien serveur local déjà lancé | Arrête-le (`Ctrl+C`) ou `docker compose down` puis relance |
| Site ouvert mais **rien ne se connecte** | `VITE_API_URL` pointe sur un ancien port (ex. 8011) | `frontend/.env.local` → `http://localhost:8000`, puis recrée le frontend |
| « Envoi impossible / indisponible » (503) à la connexion | SMTP mal configuré / Mailpit éteint | Voir §8 ; vérifier `docker compose ps` (mailpit) et les logs backend |
| Code e-mail jamais reçu en vrai Gmail | Mailpit actif (`SMTP_HOST=mailpit`) | Passer en vrai SMTP (§8) — Mailpit ne relaie **rien** vers l’extérieur |
| **429** « Un code a déjà été envoyé » | Limite 60 s entre deux codes | Attendre 1 min, ou lire le code précédent dans Mailpit |
| **409** email déjà utilisée | Compte déjà existant (tout rôle confondu) | Se connecter, ou changer d’e-mail / supprimer le compte (§7) |
| Session perdue après redémarrage backend | `JWT_SECRET_KEY` faible/absente → régénérée | Fixer une vraie clé ≥ 32 car. dans `.env` (§3) |
| `Failed to resolve import "lucide-react"` (écran rouge Vite) | Image/volume frontend antérieur à la dépendance | `docker compose up -d --build --force-recreate frontend` ; si persiste, supprimer le volume anonyme `/app/node_modules` du conteneur frontend puis recréer |
| Champs e-mail/mot de passe **restent remplis** au retour arrière | Cache navigateur (bfcache) | Corrigé par `useResetOnBfcache` sur les pages de connexion ; sinon Ctrl+F5 |
| « Table does not exist » après pull | Migrations non appliquées | `docker compose exec backend alembic upgrade head` (ou redémarrer le backend) |

---

## 12. Reste à faire (par rapport au cahier des charges V1)

Fait aujourd’hui : landing + agenda réel, inscription/connexion sécurisées
(+ codes e-mail), admin bootstrap + 2FA TOTP, créneaux Talent, publication de
missions et candidatures.

Pas encore implémenté (squelettes/placeholders) : attribution par le client et
cycle de vie complet de mission, contrainte PostgreSQL anti-chevauchement (GiST),
pointage QR/PIN, évaluations + score de fiabilité, notifications/matching
automatique, Remplacement Flash, Binôme, favoris, badges, modération et
statistiques Admin, catalogues officiels zones/compétences (zones en texte libre pour l’instant).
