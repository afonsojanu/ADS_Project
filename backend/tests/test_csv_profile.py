import pytest
from fastapi import HTTPException

from ads.csv_profile import parse_csv, profile_csv


def test_profile_preserves_empty_values_and_counts_duplicates():
    original = b"id,value,group\r\n1,2.5,A\r\n2,,NA\r\n1,2.5,A\r\n"
    profile = profile_csv(original)
    assert profile["row_count"] == 3
    assert profile["duplicate_rows"] == 1
    assert profile["columns"][0]["inferred_type"] == "integer"
    assert profile["columns"][1]["inferred_type"] == "number"
    assert profile["columns"][1]["missing"] == 1
    assert profile["columns"][2]["missing"] == 0
    assert profile["sample"][1] == ["2", "", "NA"]
    assert original.endswith(b"1,2.5,A\r\n")


@pytest.mark.parametrize(
    "content",
    [
        b"",
        b"x,y\n",
        b"x,x\n1,2\n",
        b"x,y\n1\n",
        b'x,y\n"unterminated,2\n',
        b"x,y\n1,2,3\n",
        b"x\n\xff\n",
        b"x\n\x00\n",
    ],
)
def test_invalid_csv_is_rejected(content):
    with pytest.raises(HTTPException) as error:
        parse_csv(content)
    assert error.value.status_code == 422


def test_utf8_bom_and_explicit_separator():
    header, rows = parse_csv("\ufeffcidade;valor\nÉvora;3\n".encode(), ";")
    assert header == ["cidade", "valor"]
    assert rows == [["Évora", "3"]]


def test_non_finite_numbers_remain_text():
    profile = profile_csv(b"value\nNaN\nInfinity\n1e999\n")
    assert profile["columns"][0]["inferred_type"] == "text"
    assert profile["columns"][0]["minimum"] is None


def test_shape_and_field_limits():
    with pytest.raises(HTTPException) as error:
        parse_csv((",".join(f"c{i}" for i in range(129)) + "\n").encode())
    assert error.value.status_code == 413
    with pytest.raises(HTTPException) as error:
        parse_csv(b"value\n" + b"a" * 65537 + b"\n")
    assert error.value.status_code == 422
