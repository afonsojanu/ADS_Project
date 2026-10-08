import csv
import io
import math
import re

from fastapi import HTTPException

csv.field_size_limit(65536)
MAX_ROWS = 50000
MAX_COLUMNS = 128
MAX_CELLS = 1000000


def parse_csv(content: bytes, separator: str = ",") -> tuple[list[str], list[list[str]]]:
    if separator not in (",", ";", "\t"):
        raise HTTPException(422, "Escolha vírgula, ponto e vírgula ou tabulação como separador.")
    try:
        decoded = content.decode("utf-8-sig", errors="strict")
    except UnicodeDecodeError as exc:
        raise HTTPException(
            422, "O ficheiro deve usar UTF-8. Converta o encoding antes de importar."
        ) from exc
    if any(ord(c) < 32 and c not in "\r\n\t" for c in decoded):
        raise HTTPException(422, "O ficheiro contém caracteres de controlo ou conteúdo binário.")
    try:
        reader = csv.reader(io.StringIO(decoded, newline=""), delimiter=separator, strict=True)
        header = next(reader, None)
        if not header or not any(header):
            raise HTTPException(422, "O CSV está vazio ou não tem cabeçalho.")
        if len(header) > MAX_COLUMNS:
            raise HTTPException(413, "O CSV excede o limite de 128 colunas.")
        if any(not name.strip() or len(name) > 256 for name in header):
            raise HTTPException(
                422, "Cada coluna deve ter um nome não vazio de até 256 caracteres."
            )
        if len(set(header)) != len(header):
            raise HTTPException(422, "O cabeçalho tem nomes de colunas repetidos.")
        rows = []
        for index, row in enumerate(reader, start=2):
            if len(row) != len(header):
                raise HTTPException(
                    422, f"A linha {index} tem um número de campos diferente do cabeçalho."
                )
            rows.append(row)
            if len(rows) > MAX_ROWS or len(rows) * len(header) > MAX_CELLS:
                raise HTTPException(413, "O CSV excede 50 000 linhas ou 1 000 000 de células.")
        if not rows:
            raise HTTPException(422, "O CSV tem cabeçalho mas não tem linhas de dados.")
        return header, rows
    except csv.Error as exc:
        raise HTTPException(
            422, "O CSV está malformado ou contém um campo acima de 64 KiB."
        ) from exc


def profile_csv(content: bytes, separator: str = ",") -> dict:
    header, rows = parse_csv(content, separator)
    columns = []
    for index, name in enumerate(header):
        values = [row[index] for row in rows if row[index] != ""]
        numeric = []
        for value in values:
            try:
                number = float(value)
                if not math.isfinite(number):
                    break
                numeric.append(number)
            except (ValueError, OverflowError):
                break
        kind = "unknown" if not values else "text"
        if values and len(numeric) == len(values):
            kind = (
                "integer"
                if all(re.fullmatch(r"[+-]?\d+", value.strip()) for value in values)
                else "number"
            )
        columns.append(
            {
                "name": name,
                "inferred_type": kind,
                "missing": len(rows) - len(values),
                "distinct": len(set(values)),
                "minimum": min(numeric) if kind in ("integer", "number") else None,
                "maximum": max(numeric) if kind in ("integer", "number") else None,
            }
        )
    return {
        "row_count": len(rows),
        "column_count": len(header),
        "columns": columns,
        "duplicate_rows": len(rows) - len({tuple(row) for row in rows}),
        "sample": [[value[:160] for value in row] for row in rows[:20]],
        "sample_cell_limit": 160,
        "sample_truncated": any(len(value) > 160 for row in rows[:20] for value in row),
        "sample_limit": 20,
        "missing_policy": "Apenas campos vazios; espaços e tokens como NA são preservados.",
        "type_scope": "Tipos inferidos do conteúdo; não são um schema validado da fonte.",
    }
