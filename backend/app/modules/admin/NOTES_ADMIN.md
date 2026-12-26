# Notes du module admin

Journal des décisions, des hypothèses et des besoins hors périmètre.

## À faire avant la Pull Request

- [x] Relancer **toute** la suite Pytest sur PostgreSQL 16, avec Python 3.12. `tests/admin/`
  utilise SQLite, qui laisse passer des erreurs que PostgreSQL refuse (clés étrangères, par
  exemple). La CI n'a pas de PostgreSQL et ne fait donc pas ce contrôle.
  - Fait le 26/12/2026 sur le commit `d546f49` : 237 tests réussis sur 237 (PostgreSQL 16.16,
    Python 3.12.16). À refaire si le backend change, par exemple après une fusion.
- [ ] Vérifier que `main.py` contient les lignes de la partie 1.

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

### 3. Module auth : format du token à valider avec le collègue

`admin/dependencies.py` contient une version TEMPORAIRE de `get_current_user` et
`require_admin`. Elle suppose un JWT envoyé dans `Authorization: Bearer <token>`, signé avec
`JWT_SECRET_KEY` et `JWT_ALGORITHM` :

```json
{ "sub": "<id de l'utilisateur, UUID en texte>", "role": "admin", "exp": 1790000000 }
```

- `sub` et `exp` sont obligatoires.
- `role` (`talent`, `client` ou `admin`) est prévu dans le token, mais le backend admin ne s'y
  fie pas : il relit le rôle et `is_active` en base à chaque requête.
- 401 : token absent, invalide ou expiré, utilisateur inconnu ou suspendu. 403 : pas admin.

Quand le module auth sera prêt : supprimer ces deux fonctions et importer les siennes dans
`admin/router.py`.

### 4. `backend/app/core/config.py` : clé JWT par défaut

`jwt_secret_key` vaut `change_me` si la variable `JWT_SECRET_KEY` manque. N'importe qui pourrait
alors fabriquer un token admin. Proposition : retirer la valeur par défaut, pour que
l'application refuse de démarrer sans clé.

### 5. Table `skills` (module talents) : unicité du nom

La contrainte actuelle distingue les majuscules (« Caisse » et « caisse » sont acceptés). Le
service admin refuse ces doublons, mais pas si deux ajouts arrivent exactement en même temps.
Proposition : un index unique sur `lower(name)`, comme pour `zones`.

### 6. Frontend : token, accès et mise en page

- `features/admin/api.ts` lit le token dans `localStorage`, clé `access_token`. C'est une
  hypothèse à valider avec le collègue de l'authentification. À terme, utiliser le client commun
  `src/api/client.ts` (vide aujourd'hui).
- `src/routes/ProtectedRoute.tsx` est vide : les écrans `/admin/...` s'ouvrent sans connexion, mais
  n'affichent aucune donnée, car l'API répond 401.
- `src/layouts/AdminLayout.tsx` est vide : le menu latéral et la barre du haut de la maquette
  restent à faire, avec les composants communs `Button`, `Input`, etc.
- `frontend/index.html` : remplacer `lang="en"` par `lang="fr"` et le titre `frontend-tmp`.

### 7. `frontend/package.json` : tester les clics

Ajouter `jsdom`, `@testing-library/react` et `@testing-library/user-event` dans
`devDependencies`. Sans eux, les tests Vitest couvrent les appels API et l'affichage, pas les
clics.

### 8. Tous les modules : respecter la suspension d'un compte

Suspendre un compte met `users.is_active` à `false`. Seules les routes admin le vérifient
aujourd'hui. La connexion et la future dépendance commune `get_current_user` doivent refuser un
compte inactif à chaque requête, sinon un compte suspendu garde l'accès avec son token.

### 9. Création des signalements : à attribuer

Aucune route ne permet à un talent ou à un client de signaler un compte. Le module admin sait
seulement lister et clore. Le module qui créera un `Report` doit laisser le statut par défaut,
`en_attente`.

### 10. Module users : table `verification_badges`

- **Création des demandes** : aucune route ne permet encore de demander un badge. Elle doit
  laisser le statut par défaut, `en_attente`.
- **Nouvelle demande après un refus** : la contrainte `uq_user_badge` n'accepte qu'une ligne par
  utilisateur et par type. Il faut remettre la même ligne `en_attente`, changer `proof_url` et
  `requested_at`, et vider `reviewed_by_id` et `reviewed_at`.
- **Motif de refus** : aucune colonne ne permet de l'enregistrer. Proposition : ajouter
  `rejection_reason` (texte, facultatif), pour que l'utilisateur sache quoi corriger.
- **Types de badge** : `badge_type` est un texte libre. Fixer une liste commune (étudiant,
  téléphone, e-mail).

### 11. Stockage des justificatifs

Une carte étudiante est une donnée personnelle (loi 09-08). Le fichier derrière `proof_url` ne
doit pas être accessible à toute personne qui a le lien : prévoir un accès réservé aux admins ou
un lien qui expire, et une durée de conservation.

### 12. Tableau de bord : données manquantes

- **Module missions** : ajouter `completed_at`, rempli au passage à `terminee`. En attendant, une
  mission terminée est datée par `check_out_at`, sinon par `updated_at`. Dans ce second cas, elle
  change de semaine si quelqu'un la modifie après coup.
- **Module auth** : ajouter `last_login_at` à `users`. En attendant, un utilisateur « actif » est
  un talent ou un client qui a postulé, publié une mission, pointé ou laissé un avis dans la
  semaine. Une simple visite n'est pas comptée.

### 13. À trancher par l'équipe : la maquette et le cahier des charges divergent

- **Cahier des charges** (partie 8 et Remplacement Flash) : le client publie une mission, les
  talents postulent, le client choisit.
- **Maquette** (`waggle-code.html`) : le client propose une mission à un talent, qui accepte ou
  refuse (« Nouvelle proposition », « Proposition acceptée », etc.).

Le module admin suit le cahier des charges, comme les tables `missions` et `applications`. Les
écrans talent et client de la maquette sont à revoir si l'équipe confirme ce choix. Sur le tableau
de bord, « Taux d'acceptation des propositions » (maquette) est devenu « des candidatures » : il
mesure la part de candidatures retenues.

### 14. E-mails : module notifications et `backend/app/core/email.py`

- `admin/email_templates.py` contient les textes des huit e-mails. Le module notifications doit le
  reprendre comme source unique, pour que l'aperçu admin montre ce qui est vraiment envoyé.
- `core/email.py` est vide : aucun e-mail ne part aujourd'hui. L'envoi est à coder, avec ses
  réglages (serveur, expéditeur) dans `config.py` et `.env.example`.
- Si les e-mails sont envoyés en HTML, échapper les valeurs (nom, titre de mission) : elles
  viennent des utilisateurs.
- Respecter les préférences de notification et ne pas écrire à un compte suspendu.

### 15. Paramètres : modules auth et notifications

- **Module auth** : prévoir le changement d'e-mail et de mot de passe. L'e-mail sert à se
  connecter : il faut redemander le mot de passe actuel et confirmer la nouvelle adresse. En
  attendant, l'admin voit son e-mail sans pouvoir le modifier.
- **Module notifications** : lire `admin_preferences` avant de prévenir un admin d'une demande de
  badge (`notify_badges`) ou d'un signalement (`notify_reports`). Sans ligne pour cet admin, les
  deux sont activés.

### 16. Branche `feat/client-dashboards` : à accorder avant de fusionner

Vu le 26/12/2026, la branche n'est pas encore dans `develop`. Git la fusionne sans conflit avec
`feat/admin`, mais il reste à accorder :

- **Alembic** : `20261225_0003` (missions) et `20261226_0003` (admin) partent toutes deux de
  `20261225_0002`. Une fois fusionnées, il y a deux « heads » et `alembic upgrade head` échoue. La
  deuxième branche fusionnée devra ajouter une migration de fusion (`alembic merge heads`).
- **Token** : il est dans un cookie HttpOnly `access_token`, sans le rôle. Le module admin
  l'attend dans l'en-tête `Authorization`. Il faudra adapter `dependencies.py` et `api.ts`.
- **`main.py`** : la branche le modifie sans y brancher le module admin (partie 1).
- **Missions** : `mission_date`, `start_time` et `end_time` deviennent obligatoires. Les tests
  d'« Activité », qui créent des missions, seront à compléter.
- **Parcours** : les statuts `proposee` et `refusee` ajoutent la proposition directe du client au
  talent, comme dans la maquette (partie 13). Revoir alors le taux d'acceptation et les e-mails.

### 17. Aide : règles à garder à jour

- **Règles des missions** : `features/admin/faq.ts` cite le délai de 12 h, les pourcentages de la
  fiabilité (50, 30 et 20 %), le QR code et le code PIN. Si l'équipe change une règle, corriger ce
  fichier. Au 26/12/2026, la validation par code PIN n'est pas encore codée.
- **Compte suspendu** : la réponse dit que la personne ne peut plus utiliser FlexWork. Ce sera vrai
  quand la connexion et les autres modules vérifieront `is_active` (partie 8).
- **Aide du client et du talent** : la maquette y reprend les questions sur les missions. L'équipe
  pourra partager ces textes. Pour l'annulation, la maquette parle de toutes les annulations ; ici,
  seules celles du talent comptent dans son score, comme dans `feat/client-dashboards`.

## Décisions

- **Zones** : une zone est désactivée (`is_active = false`), jamais supprimée. Son nom est
  unique sans tenir compte des majuscules.
- **Compétences** : la suppression est refusée (409) si un talent ou une mission utilise la
  compétence. Sinon, `ON DELETE CASCADE` la retirerait partout sans prévenir.
- **Statut d'un compte** : calculé, pas stocké. `suspendu` si `is_active` est faux, sinon
  `signale` s'il a un signalement `en_attente`, sinon `actif`.
- **Suspension** : un admin ne peut changer ni son propre statut, ni celui d'un autre admin (409).
- **Signalements** : `en_attente`, puis `traite` ou `rejete`, avec une note obligatoire. Un
  signalement clos n'est plus modifiable, et un admin ne traite pas un signalement qui le vise.
  Clore un signalement ne suspend jamais le compte automatiquement.
- **Badges** : `en_attente`, puis `valide` ou `refuse`, sans motif. La décision est définitive et
  un admin ne décide pas de sa propre demande. Valider un badge ne modifie ni
  `email_verified_at`, ni `phone_verified_at` : c'est le rôle du module auth.
- **Liens des justificatifs** : l'API ne renvoie que les liens `http` et `https`. Sinon,
  `proof_url` vaut `null` et `proof_blocked` vaut `true`.
- **Tableau de bord** : le taux d'acceptation est `retenue` / (`retenue` + `non_retenue`), depuis
  le début. Il vaut `null` sans aucune décision. Les semaines vont du lundi au dimanche, à
  l'heure du Maroc. Les comptes signalés incluent les comptes suspendus, car le signalement reste
  à traiter.
- **E-mails** : aperçu en lecture seule, avec des données fictives. Le nom du produit, FlexWork,
  est écrit seulement dans `APP_NAME` (`email_templates.py`). La maquette dit « Waggle ».
- **Paramètres** : `/admin/me` ne concerne que l'admin connecté. Le journal note
  `profile.update` et `preferences.update`, sans les valeurs.
- **Données des comptes** : l'API ne renvoie ni e-mail, ni téléphone, ni `password_hash`. La
  recherche accepte quand même l'e-mail.
- **Journal** : `admin_action_logs` enregistre qui, quoi, quand et sur quelle cible. Il n'a
  aucune colonne de texte libre, pour ne pas y écrire de donnée personnelle (loi 09-08).
- **Migration `20261226_0003`** : elle vérifie si les tables existent, car `0001_initial` crée
  toutes les tables des modèles actuels sur une base neuve.
- **Tests** : `tests/admin/` utilise SQLite en mémoire, car la CI n'a pas de PostgreSQL.
  Ils montent le router admin dans une application de test, sans dépendre de `app/main.py`.
