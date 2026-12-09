from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    DATABASE_URL: str = "mysql+pymysql://root:@127.0.0.1:3306/ecovision_db?charset=utf8mb4"
    JWT_SECRET: str = "ecovision-sena-adso-2026-super-secret-key-change-in-prod"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_HOURS: int = 8
    MQTT_HOST: str = "127.0.0.1"
    MQTT_PORT: int = 1883
    MQTT_ENABLED: bool = False
    SIMULATOR_AUTO_START: bool = True
    SIMULATOR_INTERVAL_SECONDS: int = 15
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://localhost:8080"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
