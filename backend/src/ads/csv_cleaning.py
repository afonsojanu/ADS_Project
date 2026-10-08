import csv
import hashlib
import io
from typing import Literal

from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator

from ads.csv_profile import parse_csv, profile_csv


class CleaningPlan(BaseModel):
    model_config = ConfigDict(extra="forbid")
    columns: list[str] = Field(min_length=1, max_length=128)
    drop_duplicates: bool = False
    missing_policy: Literal["keep", "drop", "constant"] = "keep"
    constant: str = Field(default="", max_length=256)

    @field_validator("columns")
    @classmethod
    def unique_columns(cls, values):
        if len(set(values)) != len(values):
            raise ValueError("Duplicate columns")
        return values


class CleaningConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan: CleaningPlan
    expected_sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    expected_revision: int = Field(ge=0)


class BoundedCSV:
    def __init__(self, limit):
        self.limit = limit
        self.buffer = io.BytesIO()

    def write(self, value):
        encoded = value.encode("utf-8")
        if self.buffer.tell() + len(encoded) > self.limit:
            raise HTTPException(413, "O resultado excede o limite permitido para um ficheiro.")
        self.buffer.write(encoded)
        return len(value)


def serialize_csv(header: list[str], rows: list[list[str]], limit: int) -> bytes:
    output = BoundedCSV(limit)
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(header)
    writer.writerows(rows)
    return output.buffer.getvalue()


def clean_csv(
    original: bytes, separator: str, plan: CleaningPlan, limit: int
) -> tuple[bytes, dict, list[int]]:
    header, original_rows = parse_csv(original, separator)
    if any(column not in header for column in plan.columns):
        raise HTTPException(422, "A seleção contém uma coluna que não existe no original.")
    if plan.missing_policy == "constant" and not plan.constant:
        raise HTTPException(422, "Indique o valor constante para preencher campos vazios.")
    if any(ord(c) < 32 and c not in "\r\n\t" for c in plan.constant):
        raise HTTPException(422, "O valor constante contém caracteres de controlo não suportados.")
    positions = [header.index(column) for column in plan.columns]
    result = []
    lineage = []
    seen = set()
    duplicates = missing_rows = filled = 0
    for index, source in enumerate(original_rows):
        row = [source[position] for position in positions]
        key = tuple(row)
        if plan.drop_duplicates and key in seen:
            duplicates += 1
            continue
        seen.add(key)
        if plan.missing_policy == "drop" and "" in row:
            missing_rows += 1
            continue
        if plan.missing_policy == "constant":
            filled += row.count("")
            row = [plan.constant if value == "" else value for value in row]
        result.append(row)
        lineage.append(index)
    content = serialize_csv(plan.columns, result, limit)
    profile = (
        profile_csv(content)
        if result
        else {
            "row_count": 0,
            "column_count": len(plan.columns),
            "duplicate_rows": 0,
            "columns": [
                {
                    "name": name,
                    "inferred_type": "unknown",
                    "missing": 0,
                    "distinct": 0,
                    "minimum": None,
                    "maximum": None,
                }
                for name in plan.columns
            ],
            "sample": [],
            "sample_limit": 20,
            "sample_cell_limit": 160,
            "sample_truncated": False,
            "missing_policy": "Apenas campos vazios.",
            "type_scope": "Sem dados para inferir tipos.",
        }
    )
    report = {
        "original_rows": len(original_rows),
        "result_rows": len(result),
        "original_columns": len(header),
        "result_columns": len(plan.columns),
        "removed_columns": [column for column in header if column not in plan.columns],
        "removed_duplicates": duplicates,
        "removed_missing_rows": missing_rows,
        "filled_cells": filled,
        "result_sha256": hashlib.sha256(content).hexdigest(),
        "operations": [
            {"operation": "select_columns", "columns": plan.columns},
            {
                "operation": "drop_duplicates",
                "enabled": plan.drop_duplicates,
                "scope": "Valores das colunas selecionadas, antes do tratamento de vazios.",
            },
            {
                "operation": "missing_values",
                "policy": plan.missing_policy,
                "constant": plan.constant if plan.missing_policy == "constant" else None,
            },
        ],
        "fit_scope": "Esta limpeza não aprende parâmetros dos dados.",
        "output_encoding": "utf-8",
        "output_separator": ",",
        "output_newline": "LF",
        "profile": profile,
    }
    return content, report, lineage
