import logging
import time
from datetime import timedelta

from sqlalchemy import delete, or_, select, update

from app.config import Settings
from app.db import build_engine, locked_row, now, session_factory
from app.documents import safe_path
from app.errors import IntegrationError
from app.integrations import PackageBridge
from app.models import Document, Job, RateCounter, WorkerHeartbeat, uid

logger = logging.getLogger(__name__)


class Worker:
    def __init__(self, sessions, settings, bridge=None):
        self.sessions = sessions
        self.settings = settings
        self.bridge = bridge or PackageBridge(settings)
        self.id = uid()

    def beat(self):
        with self.sessions() as db:
            db.merge(WorkerHeartbeat(id=self.id, updated_at=now()))
            db.execute(delete(RateCounter).where(RateCounter.expires_at < now()))
            db.execute(
                delete(WorkerHeartbeat).where(
                    WorkerHeartbeat.updated_at < now() - timedelta(days=1)
                )
            )
            db.commit()

    def claim(self):
        with self.sessions() as db:
            candidates = list(
                db.scalars(
                    select(Job)
                    .where(
                        or_(
                            Job.status == "queued",
                            (Job.status == "processing") & (Job.lease_until < now()),
                        )
                    )
                    .order_by(Job.created_at)
                    .limit(20)
                )
            )
            for job in candidates:
                document = locked_row(db, Document, Document.id == job.document_id)
                active = db.scalar(
                    select(Job.id).where(
                        Job.document_id == job.document_id,
                        Job.id != job.id,
                        Job.status == "processing",
                        Job.lease_until >= now(),
                    )
                )
                if active:
                    continue
                old_status, old_attempts = job.status, job.attempts
                claim_token = uid()
                result = db.execute(
                    update(Job)
                    .where(Job.id == job.id, Job.status == old_status, Job.attempts == old_attempts)
                    .values(
                        status="processing",
                        attempts=old_attempts + 1,
                        lease_token=claim_token,
                        lease_until=now() + timedelta(seconds=self.settings.job_lease_seconds),
                        heartbeat_at=now(),
                        updated_at=now(),
                    ),
                    execution_options={"synchronize_session": False},
                )
                if result.rowcount != 1:
                    db.rollback()
                    continue
                if old_attempts >= self.settings.max_job_attempts:
                    job.status = "failed"
                    job.error = {
                        "code": "attempts_exhausted",
                        "message": "Worker recovery attempts exhausted; retry manually.",
                    }
                    if not document.retired_at or job.job_type == "retire":
                        document.status = "retirement_failed" if document.retired_at else "failed"
                    db.commit()
                    continue
                if document.retired_at and job.job_type == "ingest":
                    job.status = "cancelled"
                    db.commit()
                    continue
                if job.job_type == "ingest":
                    document.status = "processing"
                payload = {
                    "operation": job.job_type,
                    "document_id": document.id,
                    "version": document.version,
                }
                if job.job_type == "ingest":
                    payload.update(
                        file_path=str(safe_path(self.settings.upload_dir, document.storage_path)),
                        metadata={
                            **document.metadata_json,
                            "schema_version": "1.0",
                            "document_id": document.id,
                            "version": document.version,
                            "sha256": document.sha256,
                            "file_type": document.file_type,
                        },
                    )
                db.commit()
                return job.id, claim_token, payload
        return None

    def run_once(self):
        self.beat()
        claimed = self.claim()
        if not claimed:
            return False
        job_id, token, payload = claimed
        result, error = None, None
        try:
            result = self.bridge.process(payload)
        except IntegrationError as exc:
            error = {"code": exc.code, "message": exc.message}
        except Exception:
            logger.error("Job failed: %s", job_id)
            error = {
                "code": "processing_failed",
                "message": "Document processing failed. Retry or contact the administrator.",
            }
        with self.sessions() as db:
            document = locked_row(db, Document, Document.id == payload["document_id"])
            job = db.scalar(select(Job).where(Job.id == job_id).with_for_update())
            if job.lease_token != token:
                return True  # A stale worker must never overwrite a newer claim.
            job.error = error
            job.updated_at = now()
            job.heartbeat_at = now()
            job.lease_until = None
            job.status = "failed" if error else ("retired" if job.job_type == "retire" else "ready")
            if job.job_type == "retire":
                document.status = "retirement_failed" if error else "retired"
            elif not document.retired_at:
                document.status = "failed" if error else "ready"
                document.index_info = result
            db.commit()
        self.beat()
        return True


def main():
    logging.basicConfig(level=logging.INFO)
    settings = Settings()
    engine = build_engine(settings.database_url)
    worker = Worker(session_factory(engine), settings)
    try:
        while True:
            try:
                if not worker.run_once():
                    time.sleep(settings.worker_poll_seconds)
            except Exception:
                logger.error("Worker could not access its database; retrying.")
                time.sleep(settings.worker_poll_seconds)
    except KeyboardInterrupt:
        pass
    finally:
        engine.dispose()


if __name__ == "__main__":
    main()
