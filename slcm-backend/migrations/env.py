from logging.config import fileConfig

from alembic import context

from app import models  # noqa: F401
from app.config import Settings
from app.db import Base, UTCDateTime, build_engine

config = context.config
if config.config_file_name:
    fileConfig(config.config_file_name)
url = config.get_main_option("sqlalchemy.url") or Settings().database_url


def render_item(kind, obj, autogen_context):
    if kind == "type" and isinstance(obj, UTCDateTime):
        return "sa.DateTime(timezone=True)"
    return False


if context.is_offline_mode():
    context.configure(
        url=url,
        target_metadata=Base.metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_item=render_item,
    )
    with context.begin_transaction():
        context.run_migrations()
else:
    engine = build_engine(url)
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=Base.metadata,
            render_item=render_item,
            compare_type=True,
        )
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()
