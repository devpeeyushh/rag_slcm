"""Prepare a local demo without changing an existing .env or resetting accounts."""

import secrets
from pathlib import Path

from alembic import command
from alembic.config import Config
from dotenv import dotenv_values

from app.config import Settings
from app.seed import seed


def main():
    root = Path(__file__).resolve().parents[1]
    if Path.cwd().resolve() != root:
        raise SystemExit("Run this command from the slcm-backend directory.")
    env = root / ".env"
    if not env.exists():
        content = (root / ".env.example").read_text(encoding="utf-8")
        for variable in (
            "SESSION_SERVER_KEY",
            "SEED_ADMIN_PASSWORD",
            "SEED_STUDENT_PASSWORD",
            "POSTGRES_PASSWORD",
        ):
            content = content.replace(f"\n{variable}=\n", f"\n{variable}={secrets.token_hex(24)}\n")
        env.write_text(content, encoding="utf-8")
    settings = Settings()
    if settings.environment == "production" or not settings.demo_mode:
        raise SystemExit("Local setup requires development/demo settings.")
    config = Config("alembic.ini")
    command.upgrade(config, "head")
    values = dotenv_values(env)
    seed(
        settings, values.get("SEED_ADMIN_PASSWORD") or "", values.get("SEED_STUDENT_PASSWORD") or ""
    )
    print("Database migrated; synthetic admin and student accounts are ready.")
    print("Passwords are in your local .env (SEED_ADMIN_PASSWORD / SEED_STUDENT_PASSWORD).")
    print("Start the API: uv run uvicorn app.main:create_app --factory --no-proxy-headers --reload")


if __name__ == "__main__":
    main()
