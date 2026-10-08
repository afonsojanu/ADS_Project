import hashlib
import json
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DESTINATION = Path.home() / "Downloads" / "ADS"
REFERENCE = sys.argv[1] if len(sys.argv) > 1 else "v1.0.0"
DESTINATION.mkdir(parents=True, exist_ok=True)
commit = (
    subprocess.check_output(["git", "rev-parse", REFERENCE + "^{commit}"], cwd=ROOT)
    .decode()
    .strip()
)
archive = DESTINATION / "ADS_Project_1.0.0_Codigo.zip"
subprocess.run(
    [
        "git",
        "archive",
        "--format=zip",
        "--prefix=ADS_Project/",
        "--output=" + str(archive),
        REFERENCE,
    ],
    cwd=ROOT,
    check=True,
)
with zipfile.ZipFile(archive) as bundle:
    names = bundle.namelist()
    assert "ADS_Project/README.md" in names
    assert "ADS_Project/demo/victoria-water-storage.csv" in names
    assert not any(
        "node_modules/" in name or "/.venv/" in name or name.endswith("/.env") for name in names
    )
for name in ("victoria-water-storage.csv", "proveniencia.json", "README.md"):
    (DESTINATION / ("ADS_Demo_" + name)).write_bytes((ROOT / "demo" / name).read_bytes())
files = [
    archive,
    *sorted(DESTINATION.glob("ADS_Project_*.pdf")),
    DESTINATION / "ADS_Dataset_Demonstracao_1.0.0.zip",
    *sorted(DESTINATION.glob("ADS_Demo_*")),
]
manifest = {
    "version": "1.0.0",
    "reference": REFERENCE,
    "source_commit": commit,
    "mode": "local Docker",
    "files": {
        file.name: {
            "bytes": file.stat().st_size,
            "sha256": hashlib.sha256(file.read_bytes()).hexdigest(),
        }
        for file in files
        if file.is_file()
    },
    "pending_human_validation": [
        "colleague usability trial",
        "independent README run",
        "presentation rehearsal and professor delivery instructions",
    ],
}
(DESTINATION / "ADS_Entrega_1.0.0.json").write_text(
    json.dumps(manifest, ensure_ascii=False, indent=2)
)
print(
    json.dumps(
        {"archive": str(archive), "source_commit": commit, "files": len(manifest["files"])},
        indent=2,
    )
)
