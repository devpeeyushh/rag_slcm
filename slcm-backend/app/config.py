from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./data/slcm.db"
    upload_dir: Path = Path("data/uploads")
    session_server_key: SecretStr
    app_origin: str = "http://localhost:8000"
    cookie_secure: bool = False
    demo_mode: bool = True
    session_hours: int = Field(default=8, ge=1, le=24)
    max_upload_bytes: int = Field(default=10 * 1024 * 1024, ge=1)
    max_expanded_bytes: int = Field(default=50 * 1024 * 1024, ge=1)
    max_extracted_chars: int = Field(default=1_000_000, ge=1)
    max_pdf_pages: int = Field(default=100, ge=1)
    job_timeout_seconds: int = Field(default=90, ge=1)
    job_lease_seconds: int = Field(default=120, ge=10)
    chat_timeout_seconds: int = Field(default=45, ge=1)
    chat_lease_seconds: int = Field(default=90, ge=10)
    worker_poll_seconds: float = Field(default=2, ge=0.05)
    worker_stale_seconds: int = Field(default=150, ge=10)
    max_job_attempts: int = Field(default=3, ge=1, le=10)
    login_per_minute: int = Field(default=5, ge=1)
    chat_per_minute: int = Field(default=10, ge=1)
    upload_per_minute: int = Field(default=3, ge=1)
    data_module: str = "slcm_data"
    rag_module: str = "slcm_rag"
    qdrant_url: str = "http://localhost:6333"
    qdrant_api_key: SecretStr = SecretStr("")
    qdrant_collection: str = "slcm_docs_bge_small_en_v1_5"
    gemini_api_key: SecretStr = SecretStr("")
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    gemini_answer_model: str = "gemini-3.5-flash-lite"

    @model_validator(mode="after")
    def validate_configuration(self):
        if len(self.session_server_key.get_secret_value()) < 32:
            raise ValueError("SESSION_SERVER_KEY must contain at least 32 random characters")
        self.app_origin = self.app_origin.rstrip("/")
        if self.job_lease_seconds <= self.job_timeout_seconds:
            raise ValueError("Job lease must exceed the job operation timeout")
        if self.chat_lease_seconds <= self.chat_timeout_seconds:
            raise ValueError("Chat lease must exceed the answer timeout")
        if self.environment == "production":
            if not self.cookie_secure or not self.app_origin.startswith("https://"):
                raise ValueError("Production requires HTTPS and COOKIE_SECURE=true")
            if self.demo_mode or not self.database_url.startswith("postgresql"):
                raise ValueError("Production requires PostgreSQL and DEMO_MODE=false")
        return self


