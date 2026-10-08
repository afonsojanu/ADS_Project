from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ADS_", env_file=".env", extra="ignore")

    database_url: SecretStr | None = None
    database_host: str = "127.0.0.1"
    database_port: int = Field(default=5440, gt=0, le=65535)
    database_user: str = "ads"
    database_password: SecretStr = SecretStr("ads_local")
    database_name: str = "ads"
    environment: str = "development"
    allowed_hosts: list[str] = ["localhost", "127.0.0.1", "backend", "testserver"]
    upstream_timeout_seconds: float = Field(default=10, gt=0, le=15)
    openaire_token: SecretStr | None = None
    max_upload_bytes: int = Field(default=20 * 1024 * 1024, gt=0, le=20 * 1024 * 1024)
    temporary_retention_hours: int = Field(default=24, gt=0, le=168)

    processing_wait_seconds: float = Field(default=5, gt=0, le=10)
    max_anonymous_sessions: int = Field(default=1000, gt=0, le=10000)

    def database_address(self) -> URL | str:
        if self.database_url is not None:
            return self.database_url.get_secret_value()
        return URL.create(
            "postgresql+asyncpg",
            username=self.database_user,
            password=self.database_password.get_secret_value(),
            host=self.database_host,
            port=self.database_port,
            database=self.database_name,
        )
