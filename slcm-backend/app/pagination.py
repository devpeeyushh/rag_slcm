import base64
import json
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import and_, or_

from app.errors import AppError


def paginate(db, statement, model, limit: int, cursor: str | None, scope: str, *, descending=False):
    if cursor:
        try:
            raw = json.loads(base64.urlsafe_b64decode(cursor.encode()))
            if raw["scope"] != scope:
                raise ValueError("scope")
            timestamp = datetime.fromisoformat(raw["time"])
            if timestamp.tzinfo is None:
                raise ValueError("timezone")
            timestamp = timestamp.astimezone(UTC)
            item_id = str(UUID(raw["id"]))
        except (ValueError, TypeError, KeyError, UnicodeError) as exc:
            raise AppError(422, "invalid_cursor", "Pagination cursor is invalid.") from exc
        if descending:
            statement = statement.where(
                or_(
                    model.created_at < timestamp,
                    and_(model.created_at == timestamp, model.id < item_id),
                )
            )
        else:
            statement = statement.where(
                or_(
                    model.created_at > timestamp,
                    and_(model.created_at == timestamp, model.id > item_id),
                )
            )
    ordering = (
        (model.created_at.desc(), model.id.desc())
        if descending
        else (model.created_at, model.id)
    )
    rows = list(db.scalars(statement.order_by(*ordering).limit(limit + 1)))
    next_cursor = None
    if len(rows) > limit:
        last = rows[limit - 1]
        next_cursor = base64.urlsafe_b64encode(
            json.dumps(
                {"scope": scope, "time": last.created_at.isoformat(), "id": last.id}
            ).encode()
        ).decode()
    return rows[:limit], next_cursor

