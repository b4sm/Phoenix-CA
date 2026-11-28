from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    ENVIRONMENT: str = "production"
    LOG_LEVEL: str = "INFO"
    CORS_ORIGINS: list[str] = ["http://localhost:3000"]
    DATABASE_URL: str

    SECRET_KEY: str = Field(min_length=32)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str
    MINIO_SECRET_KEY: str
    MINIO_USE_SSL: bool = False
    MINIO_BUCKET_YARA: str = "phoenix-yara"
    MINIO_BUCKET_HAYABUSA: str = "phoenix-hayabusa"
    PRESIGNED_URL_EXPIRE_SECONDS: int = 3600

    @field_validator("SECRET_KEY")
    @classmethod
    def reject_example_key(cls, value: str) -> str:
        if value.startswith("replace-"):
            raise ValueError("Generate a unique SECRET_KEY")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
