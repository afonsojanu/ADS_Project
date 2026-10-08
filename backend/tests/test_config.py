from pydantic import SecretStr
from sqlalchemy.engine import make_url

from ads.config import Settings


def test_database_password_keeps_special_characters():
    password = "my@pa/ss:#?&%"
    settings = Settings(database_url=None, database_password=SecretStr(password), _env_file=None)
    url = make_url(settings.database_address())
    assert url.password == password
    assert url.host == "127.0.0.1"
    assert url.database == "ads"


def test_settings_repr_does_not_expose_password():
    settings = Settings(database_password=SecretStr("very_private"), _env_file=None)
    assert "very_private" not in repr(settings)
