"""JSON-only package boundary, isolated to enforce hard operation timeouts."""

import json
import os
import subprocess
import sys

from pydantic import SecretStr

from app.errors import IntegrationError
from app.schemas import RagRequest, RagResult


class PackageBridge:
    def __init__(self, settings):
        self.settings = settings

    def run(self, operation: str, payload: dict, timeout: int):
        environment = os.environ.copy()
        for name in type(self.settings).model_fields:
            value = getattr(self.settings, name)
            if isinstance(value, SecretStr):
                value = value.get_secret_value()
            environment[name.upper()] = str(value)
        environment["PYTHONUTF8"] = "1"
        try:
            result = subprocess.run(
                [sys.executable, "-m", "app.integration_runner"],
                input=json.dumps({"operation": operation, "payload": payload}),
                capture_output=True,
                text=True,
                encoding="utf-8",
                timeout=timeout,
                env=environment,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            )
        except subprocess.TimeoutExpired as exc:
            raise IntegrationError(
                "integration_timeout", "The integration exceeded its time limit."
            ) from exc
        try:
            response = json.loads(result.stdout)
            if result.returncode or not response["ok"]:
                error = response.get("error", {})
                raise IntegrationError(
                    error.get("code", "integration_failed"),
                    error.get("message", "The integration could not complete the operation."),
                )
            return response["result"]
        except (ValueError, KeyError, TypeError) as exc:
            raise IntegrationError(
                "invalid_integration_output", "The integration returned invalid output."
            ) from exc

    def answer(self, request: RagRequest) -> RagResult:
        return RagResult.model_validate(
            self.run("answer", request.model_dump(mode="json"), self.settings.chat_timeout_seconds)
        )

    def process(self, payload: dict):
        return self.run(payload["operation"], payload, self.settings.job_timeout_seconds)
