"""Bootstrap/promote administrator accounts from local environment settings.

Usage:
    python -m app.cli.create_admin                     # ADMIN_EMAIL / ADMIN_PASSWORD
    python -m app.cli.create_admin --reset-password    # also rotate the password
    python -m app.cli.create_admin --promote ami@exemple.ma
"""

import argparse

import app.main  # noqa: F401  (registers every SQLAlchemy model)
from app.core.config import get_settings
from app.core.database import SessionLocal
from app.modules.auth.service import ensure_admin, promote_existing_to_admin


def main() -> None:
    parser = argparse.ArgumentParser(description="Gère le compte administrateur Waggle")
    parser.add_argument("--promote", metavar="EMAIL", help="Promouvoir un compte existant")
    parser.add_argument(
        "--reset-password",
        action="store_true",
        help="Remplacer le mot de passe de l'admin existant par ADMIN_PASSWORD",
    )
    args = parser.parse_args()
    settings = get_settings()

    with SessionLocal() as db:
        if args.promote:
            user = promote_existing_to_admin(db, args.promote)
            print(f"Compte promu administrateur : {user.email}")
            return

        if not settings.admin_email or not settings.admin_password:
            raise SystemExit(
                "ADMIN_EMAIL et ADMIN_PASSWORD sont requis dans .env (voir .env.example)."
            )

        try:
            user, created = ensure_admin(
                db,
                settings.admin_email,
                settings.admin_password,
                reset_password=args.reset_password,
            )
        except ValueError as exc:
            raise SystemExit(str(exc)) from exc
        print(f"{'Admin créé' if created else 'Admin déjà présent'} : {user.email}")

        for email in settings.admin_extra_email_list:
            try:
                promoted = promote_existing_to_admin(db, email)
                print(f"Compte promu administrateur : {promoted.email}")
            except LookupError:
                print(f"Ignoré (compte inexistant) : {email}")


if __name__ == "__main__":
    main()
