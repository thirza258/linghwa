from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Mandarin Academy API"
    environment: str = "development"
    database_url: str = "sqlite:///./mandarin.db"
    secret_key: str = "dev-only-secret-change-me"
    access_token_expire_minutes: int = 60 * 24 * 7
    cors_origins: str = "http://localhost:4200,http://127.0.0.1:4200"
    upload_dir: str = "uploads"

    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    openrouter_model: str = ""
    openrouter_shuffle_free_models: bool = True
    openrouter_max_model_attempts: int = 3
    openrouter_free_models: str = ""

    # Kept as a fallback for existing OpenAI-compatible deployments.
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    openai_model: str = "gpt-4o-mini"

    @property
    def configured_ai_api_key(self) -> str:
        return self.openrouter_api_key.strip() or self.openai_api_key.strip()

    @property
    def configured_ai_provider(self) -> str:
        if self.openrouter_api_key.strip():
            return "openrouter"
        if self.openai_api_key.strip():
            return "openai-compatible"
        return "local-coach"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
