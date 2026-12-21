"""Initial database seeding module.

Checks for accounts existence and seeds the initial administrator credentials
on the first boot of the application.
"""

import sys
import logging
from sqlmodel import Session, select, func
from app.config.security import get_password_hash
from app.config.settings import settings
from app.domains.auth.models import User

logger = logging.getLogger("api")


def seed_initial_admin(db: Session) -> None:
    """Verifies user counts and seeds a default administrator.

    Args:
        db: SQLModel Session connection.
    """
    try:
        # Check total active users count
        statement = select(func.count(User.id))
        user_count = db.exec(statement).one() or 0

        if user_count == 0:
            admin_username = settings.DEFAULT_ADMIN_USERNAME or "admin"
            admin_password = settings.DEFAULT_ADMIN_PASSWORD or "admin"

            if admin_password == "admin":
                logger.warning(
                    "======================================================================\n"
                    "[SECURITY WARNING]: No accounts exist in the database. Seeding default admin...\n"
                    f"  - Username: {admin_username}\n"
                    "  - Password: admin\n"
                    "PLEASE SET DEFAULT_ADMIN_PASSWORD OR ROTATE IT IMMEDIATELY.\n"
                    "======================================================================"
                )
                print(
                    "\n!!! [SECURITY WARNING] !!!\n"
                    "Default administrator user created with weak password!\n"
                    f"Username: {admin_username}\n"
                    "Set DEFAULT_ADMIN_PASSWORD in environment variables.\n",
                    file=sys.stderr
                )

            # Generate password hash using Argon2
            hashed_pw = get_password_hash(admin_password)

            admin_user = User(
                username=admin_username,
                email="admin@example.com",
                password_hash=hashed_pw,
                is_active=True,
                is_superuser=True
            )

            db.add(admin_user)
            db.commit()
            logger.info(f"Default administrator account '{admin_username}' successfully seeded.")
        else:
            logger.info("Database verification: user accounts exist. Seeding skipped.")

    except Exception:
        logger.exception("Failed to execute initial database seeding script.")
