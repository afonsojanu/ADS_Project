from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="ADS_", env_file=".env", extra="ignore")

    database_url: SecretStr = SecretStr("postgresql+asyncpg://ads:ads_local@127.0.0.1:5440/ads")
    environment: str = "development"
    allowed_hosts: list[str] = ["localhost", "127.0.0.1", "backend", "testserver"]
    upstream_timeout_seconds: float = Field(default=10, gt=0, le=15)
    max_upload_bytes: int = Field(default=20 * 1024 * 1024, gt=0)
    temporary_retention_hours: int = Field(default=24, gt=0)
