import http.cookiejar
import json
import os
import subprocess
import urllib.request
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
CHECKOUT = Path(os.environ.get("ADS_VERIFY_CHECKOUT", "/private/tmp/ads-clean-demo"))
PROJECT = os.environ.get("ADS_VERIFY_PROJECT", "ads-clean-validation")
BASE = os.environ.get("ADS_VERIFY_URL", "http://127.0.0.1:5181")
os.environ["ADS_WEB_PORT"] = str(urlsplit(BASE).port or 80)
COMPOSE = ["docker", "compose", "-p", PROJECT, "-f", str(CHECKOUT / "compose.yaml")]
OPENER = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))


def request(path, data=None):
    headers = {"X-ADS-Request": "1"}
    payload = json.dumps(data).encode() if data is not None else None
    if payload is not None:
        headers["Content-Type"] = "application/json"
    with OPENER.open(
        urllib.request.Request(BASE + path, data=payload, headers=headers), timeout=15
    ) as response:
        return json.load(response)


assert not (CHECKOUT / "frontend/node_modules").exists()
assert not (CHECKOUT / "backend/.venv").exists()
assert not (CHECKOUT / ".env").exists()
assert request("/api/ready")["status"] == "ready"
collection = request("/api/collections", {"name": "Verificação de instalação limpa"})
subprocess.run(COMPOSE + ["restart", "db", "backend"], check=True)
subprocess.run(COMPOSE + ["up", "-d", "--wait", "--wait-timeout", "120"], check=True)
assert any(value["id"] == collection["id"] for value in request("/api/collections"))
backup = subprocess.check_output(
    COMPOSE + ["exec", "-T", "db", "pg_dump", "-U", "ads", "-d", "ads", "-Fc"]
)
restore_name = "ads_restore_" + datetime.now(UTC).strftime("%H%M%S")
subprocess.run(COMPOSE + ["exec", "-T", "db", "createdb", "-U", "ads", restore_name], check=True)
subprocess.run(
    COMPOSE + ["exec", "-T", "db", "pg_restore", "-U", "ads", "-d", restore_name, "--no-owner"],
    input=backup,
    check=True,
)
count = (
    subprocess.check_output(
        COMPOSE
        + [
            "exec",
            "-T",
            "db",
            "psql",
            "-U",
            "ads",
            "-d",
            restore_name,
            "-Atc",
            "SELECT count(*) FROM collections;",
        ]
    )
    .decode()
    .strip()
)
assert int(count) >= 1
schema = (
    subprocess.check_output(
        COMPOSE + ["exec", "-T", "backend", "/app/.venv/bin/alembic", "current"]
    )
    .decode()
    .strip()
)
result = {
    "checked_at": datetime.now(UTC).isoformat(),
    "checkout_commit": subprocess.check_output(["git", "-C", str(CHECKOUT), "rev-parse", "HEAD"])
    .decode()
    .strip(),
    "clean_checkout": True,
    "ready": True,
    "persistence_after_restart": True,
    "backup_restore_separate_database": True,
    "restored_collections": int(count),
    "migration": schema,
    "url": BASE,
    "project": PROJECT,
    "backup_bytes": len(backup),
}
output = ROOT / "docs/images/instalacao/verificacao.json"
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(json.dumps(result, indent=2))
print(json.dumps(result, indent=2))
