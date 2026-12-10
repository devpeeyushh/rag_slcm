"""Run API and worker together for a single-service managed preview."""

import os
import signal
import subprocess
import sys
import time


def main() -> int:
    subprocess.run([sys.executable, "-m", "alembic", "upgrade", "head"], check=True)
    if os.getenv("SEED_DEMO_ON_START", "false").lower() == "true":
        subprocess.run([sys.executable, "-m", "app.seed"], check=True)

    worker = subprocess.Popen([sys.executable, "-m", "app.worker"])
    api = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:create_app",
            "--factory",
            "--host",
            "0.0.0.0",
            "--port",
            os.getenv("PORT", "8000"),
            "--no-proxy-headers",
        ]
    )
    children = (worker, api)
    stopping = False

    def request_shutdown(_signum, _frame):
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, request_shutdown)
    signal.signal(signal.SIGINT, request_shutdown)

    exit_code = 0
    try:
        while not stopping:
            exited = next((process for process in children if process.poll() is not None), None)
            if exited is not None:
                exit_code = exited.returncode or 1
                break
            time.sleep(0.5)
    finally:
        for process in children:
            if process.poll() is None:
                process.terminate()
        deadline = time.monotonic() + 15
        for process in children:
            remaining = max(0, deadline - time.monotonic())
            try:
                process.wait(timeout=remaining)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
