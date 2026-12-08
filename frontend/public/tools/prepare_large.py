#!/usr/bin/env python3
"""Validate and split a local CSV/TSV without uploading it or loading it into memory."""

import argparse
import csv
import hashlib
import json
import os
import shutil
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

MAX_FIELD_BYTES = 1024 * 1024
CHUNK_BYTES = 1024 * 1024


def parser():
    value = argparse.ArgumentParser(description=__doc__)
    value.add_argument("--input", type=Path, required=True, help="Local UTF-8 .csv or .tsv")
    value.add_argument("--output-dir", type=Path, required=True, help="New output directory")
    value.add_argument("--plan", type=Path, help="Optional metadata plan downloaded from ADS")
    value.add_argument("--seed", type=int, default=42)
    value.add_argument("--train", type=float, default=0.8)
    value.add_argument("--validation", type=float, default=0.1)
    value.add_argument("--group-column", help="Keep rows with the same non-empty key in one split")
    value.add_argument("--separator", choices=[",", ";"], default=",", help="CSV separator (default: comma)")
    return value


def file_hashes(path):
    sha256 = hashlib.sha256()
    md5 = hashlib.md5(usedforsecurity=False)
    with path.open("rb") as stream:
        while chunk := stream.read(CHUNK_BYTES):
            sha256.update(chunk)
            md5.update(chunk)
    return {"sha256": sha256.hexdigest(), "md5": md5.hexdigest()}


def source_plan(path, input_path, size, hashes):
    if path is None:
        return None
    plan = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(plan, dict) or plan.get("kind") != "metadata_only_preparation_plan":
        raise ValueError("O plano ADS não tem o formato esperado.")
    file = plan.get("file")
    if not isinstance(file, dict):
        raise ValueError("O plano ADS não identifica o ficheiro.")
    if file.get("name") and Path(file["name"]).name != input_path.name:
        raise ValueError("O nome do ficheiro difere do plano ADS.")
    declared_size = file.get("declared_size_bytes")
    if isinstance(declared_size, int) and declared_size != size:
        raise ValueError("O tamanho do ficheiro difere do valor declarado no plano ADS.")
    checksum = file.get("declared_checksum")
    if checksum:
        algorithm, separator, value = checksum.partition(":")
        if separator and algorithm.lower() in hashes:
            if hashes[algorithm.lower()] != value.lower():
                raise ValueError("O checksum do ficheiro difere do plano ADS.")
    return plan


def split_for(key, seed, train_fraction, validation_fraction):
    digest = hashlib.blake2b(f"{seed}:{key}".encode("utf-8"), digest_size=8).digest()
    position = int.from_bytes(digest, "big") / 2**64
    if position < train_fraction:
        return "train"
    if position < train_fraction + validation_fraction:
        return "validation"
    return "test"


def prepare(args):
    input_path = args.input.expanduser().resolve()
    output_dir = args.output_dir.expanduser().resolve()
    if not input_path.is_file() or input_path.suffix.lower() not in {".csv", ".tsv"}:
        raise ValueError("Escolha um ficheiro local .csv ou .tsv.")
    if output_dir.exists():
        raise ValueError("A pasta de saída já existe. Escolha um nome novo para preservar resultados anteriores.")
    if output_dir == input_path.parent or input_path.is_relative_to(output_dir):
        raise ValueError("A pasta de saída deve ser diferente da entrada.")
    if not (0 < args.train < 1 and 0 <= args.validation < 1 and args.train + args.validation < 1):
        raise ValueError("As frações de treino e validação devem deixar uma fração positiva para teste.")
    delimiter = "\t" if input_path.suffix.lower() == ".tsv" else args.separator
    size = input_path.stat().st_size
    original_hashes = file_hashes(input_path)
    plan = source_plan(args.plan, input_path, size, original_hashes)
    csv.field_size_limit(MAX_FIELD_BYTES)
    output_dir.parent.mkdir(parents=True, exist_ok=True)
    temporary = Path(tempfile.mkdtemp(prefix=".ads-preparacao-", dir=output_dir.parent))
    counts = {"train": 0, "validation": 0, "test": 0}
    missing_counts = []
    try:
        with input_path.open("r", encoding="utf-8-sig", newline="") as source_file:
            reader = csv.reader(source_file, delimiter=delimiter, strict=True)
            header = next(reader, None)
            if not header or any(not name.strip() for name in header) or len(set(header)) != len(header):
                raise ValueError("O cabeçalho está vazio, tem nomes vazios ou colunas repetidas.")
            if args.group_column and args.group_column not in header:
                raise ValueError("A coluna de grupos não existe no cabeçalho.")
            missing_counts = [0] * len(header)
            group_index = header.index(args.group_column) if args.group_column else None
            names = {name: f"{name}{input_path.suffix.lower()}" for name in counts}
            files = {name: (temporary / filename).open("w", encoding="utf-8", newline="") for name, filename in names.items()}
            try:
                writers = {name: csv.writer(stream, delimiter=delimiter) for name, stream in files.items()}
                for writer in writers.values():
                    writer.writerow(header)
                for row_number, row in enumerate(reader, start=1):
                    if len(row) != len(header):
                        raise ValueError(f"A linha de dados {row_number} tem {len(row)} colunas; esperadas {len(header)}.")
                    if group_index is not None and not row[group_index].strip():
                        raise ValueError(f"A linha de dados {row_number} não tem valor na coluna de grupos.")
                    for column_index, value in enumerate(row):
                        if not value.strip():
                            missing_counts[column_index] += 1
                    key = row[group_index] if group_index is not None else str(row_number)
                    destination = split_for(key, args.seed, args.train, args.validation)
                    writers[destination].writerow(row)
                    counts[destination] += 1
            finally:
                for stream in files.values():
                    stream.close()
        if not sum(counts.values()):
            raise ValueError("O ficheiro tem cabeçalho, mas não contém linhas de dados.")
        empty_splits = [name for name, count in counts.items() if count == 0]
        if empty_splits:
            raise ValueError(
                "A divisão deixou partições sem linhas ("
                + ", ".join(empty_splits)
                + "). Ajuste a semente, as proporções ou os grupos e repita."
            )
        if input_path.stat().st_size != size or file_hashes(input_path) != original_hashes:
            raise ValueError("O ficheiro original mudou durante a preparação; repita a operação.")
        output = {
            "kind": "ads_streaming_split_manifest",
            "version": 1,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "scope": "Validação estrutural e divisão determinística local. Não infere tipos, não limpa valores e não avalia adequação científica.",
            "input": {"filename": input_path.name, "size_bytes": size, "sha256": original_hashes["sha256"], "delimiter": "tab" if delimiter == "\t" else "semicolon" if delimiter == ";" else "comma", "columns": header, "missing_by_column": dict(zip(header, missing_counts, strict=True))},
            "method": {"name": "blake2b-64", "seed": args.seed, "train_fraction": args.train, "validation_fraction": args.validation, "test_fraction": 1 - args.train - args.validation, "group_column": args.group_column},
            "outputs": {name: {"filename": names[name], "rows": counts[name], "sha256": file_hashes(temporary / names[name])["sha256"]} for name in counts},
            "source_metadata_plan": plan,
        }
        (temporary / "manifest.json").write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        os.rename(temporary, output_dir)
        return output
    except Exception:
        shutil.rmtree(temporary)
        raise


def main():
    arguments = parser().parse_args()
    try:
        result = prepare(arguments)
    except (ValueError, OSError, UnicodeError, csv.Error, json.JSONDecodeError) as error:
        print(f"Erro: {error}", file=sys.stderr)
        return 1
    print(f"Preparação concluída: {sum(item['rows'] for item in result['outputs'].values())} linhas em {arguments.output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
