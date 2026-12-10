"""Run a short real-HTTP check against the local demo database; stop the server afterward."""

import socket
import threading
import time

import httpx
import uvicorn
from dotenv import dotenv_values

from app.config import Settings


def main():
    settings = Settings()
    if not settings.demo_mode or settings.environment == "production":
        raise SystemExit("This smoke check is for the synthetic local demo only.")
    password = dotenv_values(".env").get("SEED_STUDENT_PASSWORD")
    if not password:
        raise SystemExit("Run scripts.setup_local first.")
    listener = socket.socket()
    listener.bind(("127.0.0.1", 0))
    listener.listen(128)
    port = listener.getsockname()[1]
    config = uvicorn.Config(
        "app.main:create_app",
        factory=True,
        log_level="warning",
        proxy_headers=False,
        host="127.0.0.1",
        port=port,
    )
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, kwargs={"sockets": [listener]}, daemon=True)
    thread.start()
    try:
        deadline = time.monotonic() + 15
        while not server.started and time.monotonic() < deadline:
            time.sleep(0.05)
        if not server.started:
            raise RuntimeError("API did not start")
        with httpx.Client(
            base_url=f"http://127.0.0.1:{port}", timeout=10, headers={"Origin": settings.app_origin}
        ) as client:
            assert client.get("/api/v1/health/live").status_code == 200
            response = client.post(
                "/api/v1/auth/login", json={"email": "student1@example.test", "password": password}
            )
            assert response.status_code == 200, response.status_code
            client.headers["X-CSRF-Token"] = response.json()["csrf_token"]
            assert client.get("/api/v1/students/me").status_code == 200
            created = client.post(
                "/api/v1/conversations", json={"title": "Backend HTTP smoke test"}
            )
            assert created.status_code == 201
            assert (
                client.get(f"/api/v1/conversations/{created.json()['id']}/messages").status_code
                == 200
            )
            assert client.post("/api/v1/auth/logout").status_code == 204
            assert client.get("/api/v1/auth/me").status_code == 401
        print(
            "Real HTTP smoke check passed: startup, login, profile, conversation, logout and revocation."
        )
    finally:
        server.should_exit = True
        thread.join(timeout=15)
        listener.close()
        if thread.is_alive():
            raise RuntimeError("Smoke server did not stop")


if __name__ == "__main__":
    main()
