import csv
import json
import subprocess
import sys
from pathlib import Path

TOOL = Path(__file__).parents[2] / "frontend" / "public" / "tools" / "prepare_large.py"


def run_tool(*args):
    return subprocess.run(
        [sys.executable, str(TOOL), *map(str, args)],
        capture_output=True,
        text=True,
        check=False,
    )


def test_large_file_tool_keeps_groups_together_and_records_integrity(tmp_path):
    original = tmp_path / "dados.tsv"
    original.write_text(
        "grupo\tmedida\nA\t1\nA\t\nB\t3\nC\t4\nC\t5\n",
        encoding="utf-8",
    )
    plan = tmp_path / "plano.json"
    plan.write_text(
        json.dumps(
            {
                "kind": "metadata_only_preparation_plan",
                "file": {"name": original.name, "declared_size_bytes": original.stat().st_size},
                "source": {"doi": "10.1234/example"},
            }
        ),
        encoding="utf-8",
    )
    output = tmp_path / "resultado"
    result = run_tool(
        "--input",
        original,
        "--output-dir",
        output,
        "--plan",
        plan,
        "--group-column",
        "grupo",
        "--seed",
        28,
    )
    assert result.returncode == 0, result.stderr
    manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
    assert sum(entry["rows"] for entry in manifest["outputs"].values()) == 5
    assert manifest["input"]["missing_by_column"] == {"grupo": 0, "medida": 1}
    assert manifest["source_metadata_plan"]["source"]["doi"] == "10.1234/example"
    location = {}
    for split in ("train", "validation", "test"):
        with (output / f"{split}.tsv").open(encoding="utf-8", newline="") as stream:
            for row in list(csv.DictReader(stream, delimiter="\t")):
                location.setdefault(row["grupo"], split)
                assert location[row["grupo"]] == split


def test_large_file_tool_rejects_mismatched_plan_without_outputs(tmp_path):
    original = tmp_path / "dados.csv"
    original.write_text("id,value\n1,2\n", encoding="utf-8")
    plan = tmp_path / "plano.json"
    plan.write_text(
        json.dumps(
            {
                "kind": "metadata_only_preparation_plan",
                "file": {"name": original.name, "declared_checksum": "sha256:" + "0" * 64},
            }
        ),
        encoding="utf-8",
    )
    output = tmp_path / "resultado"
    result = run_tool("--input", original, "--output-dir", output, "--plan", plan)
    assert result.returncode == 1
    assert "checksum" in result.stderr
    assert not output.exists()


def test_large_file_tool_rejects_empty_splits_without_outputs(tmp_path):
    original = tmp_path / "groups.csv"
    original.write_text("group,value\nA,1\nB,2\nC,3\n", encoding="utf-8")
    output = tmp_path / "resultado"
    result = run_tool(
        "--input",
        original,
        "--output-dir",
        output,
        "--group-column",
        "group",
        "--seed",
        42,
    )
    assert result.returncode == 1
    assert "partições sem linhas" in result.stderr
    assert not output.exists()


def test_large_file_tool_processes_more_than_server_limit(tmp_path):
    original = tmp_path / "grande.csv"
    with original.open("w", encoding="utf-8") as stream:
        stream.write("id,description\n")
        for number in range(25_000):
            stream.write(f"{number},{'a' * 860}\n")
    assert original.stat().st_size > 20 * 1024 * 1024
    output = tmp_path / "resultado"
    result = run_tool("--input", original, "--output-dir", output)
    assert result.returncode == 0, result.stderr
    manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
    assert sum(entry["rows"] for entry in manifest["outputs"].values()) == 25_000
