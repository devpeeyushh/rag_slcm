import json
from pathlib import Path

from app.config import Settings
from app.main import create_app
from app.schemas import DocumentBundle, IndexResult, ParseMetadata, RagRequest, RagResult


def main():
    root = Path(__file__).resolve().parents[1] / "contracts"
    root.mkdir(exist_ok=True)
    settings = Settings(
        _env_file=None,
        session_server_key="schema-generation-only-" * 3,
        database_url="sqlite:///:memory:",
    )
    application = create_app(settings)
    (root / "openapi.json").write_text(
        json.dumps(application.openapi(), indent=2) + "\n", encoding="utf-8"
    )
    for model in (ParseMetadata, DocumentBundle, IndexResult, RagRequest, RagResult):
        (root / f"{model.__name__}.schema.json").write_text(
            json.dumps(model.model_json_schema(), indent=2) + "\n", encoding="utf-8"
        )
    from scripts.make_examples import write_examples

    write_examples(root / "examples")
    (root / "VERSION").write_text("1.0\n", encoding="utf-8")
    print("Exported OpenAPI, package schemas and teammate fixtures.")


if __name__ == "__main__":
    main()
