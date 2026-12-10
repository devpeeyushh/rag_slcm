"""Create synthetic local users. Existing accounts are never silently reset."""

import argparse
import os

from sqlalchemy import select

from app.config import Settings
from app.db import build_engine, session_factory
from app.models import StudentProfile, User
from app.security import password_hasher


def seed(settings, admin_password, student_password):
    if settings.environment == "production" or not settings.demo_mode:
        raise ValueError("Demo seeding is disabled outside demo mode")
    if any(len(value) < 12 for value in (admin_password, student_password)):
        raise ValueError("Provide separate admin/student passwords of at least 12 characters")
    if admin_password == student_password:
        raise ValueError("Admin and student passwords must differ")
    engine = build_engine(settings.database_url)
    try:
        with session_factory(engine)() as db:
            for email, name, role, password in [
                ("admin@example.test", "Demo Administrator", "admin", admin_password),
                ("student1@example.test", "Demo Student One", "student", student_password),
                ("student2@example.test", "Demo Student Two", "student", student_password),
            ]:
                if db.scalar(select(User).where(User.email == email)):
                    continue
                user = User(
                    email=email, name=name, role=role, password_hash=password_hasher.hash(password)
                )
                db.add(user)
                db.flush()
                if role == "student":
                    db.add(
                        StudentProfile(
                            user_id=user.id, department="CSE", semester=5, demo_data=True
                        )
                    )
            db.commit()
    finally:
        engine.dispose()


def main():
    argparse.ArgumentParser(description=__doc__).parse_args()
    settings = Settings()  # Reads .env; seed secrets below are loaded explicitly too.
    from dotenv import load_dotenv

    load_dotenv(override=False)
    seed(settings, os.getenv("SEED_ADMIN_PASSWORD", ""), os.getenv("SEED_STUDENT_PASSWORD", ""))
    print("Demo accounts are ready; passwords were read from configuration, not printed.")


if __name__ == "__main__":
    main()
