from urllib.parse import urlsplit

from pydantic import Field, SecretStr, model_validator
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
    public_url: str = "http://127.0.0.1:5180"
    smtp_host: str | None = None
    smtp_port: int = Field(default=1025, gt=0, le=65535)
    smtp_from: str = "ADS Project <accounts@ads.local>"
    smtp_starttls: bool = False
    smtp_user: str | None = None
    smtp_password: SecretStr = SecretStr("")
    max_anonymous_sessions: int = Field(default=1000, gt=0, le=10000)
    ollama_base_url: str | None = None
    ollama_model: str = "qwen3:4b-instruct"

    @model_validator(mode="after")
    def validate_account_delivery(self):
        public = urlsplit(self.public_url)
        if (
            public.scheme not in {"http", "https"}
            or not public.hostname
            or public.username
            or public.password
            or public.query
            or public.fragment
            or public.path not in {"", "/"}
        ):
            raise ValueError("ADS_PUBLIC_URL deve indicar a origem pública da aplicação.")
        if self.smtp_user and not self.smtp_starttls:
            raise ValueError("Ative ADS_SMTP_STARTTLS antes de configurar credenciais SMTP.")
        if self.ollama_base_url:
            model_host = urlsplit(self.ollama_base_url)
            if (
                model_host.scheme != "http"
                or model_host.hostname not in {"localhost", "127.0.0.1", "host.docker.internal"}
                or model_host.username
                or model_host.password
                or model_host.query
                or model_host.fragment
                or model_host.path not in {"", "/"}
            ):
                raise ValueError("ADS_OLLAMA_BASE_URL deve apontar para um serviço local HTTP.")
        if not self.ollama_model or len(self.ollama_model) > 100:
            raise ValueError("ADS_OLLAMA_MODEL não é válido.")
        if self.environment == "production":
            if public.scheme != "https" or public.hostname not in self.allowed_hosts:
                raise ValueError("Configure uma origem HTTPS e ADS_ALLOWED_HOSTS para produção.")
            if self.smtp_host and (not self.smtp_starttls or ".local" in self.smtp_from):
                raise ValueError("Configure um remetente e um servidor SMTP com TLS para produção.")
        return self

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
