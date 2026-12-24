"""All runtime settings. Every field can be set as an environment variable."""

from urllib.parse import urlsplit

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", env_ignore_empty=True)

    # Comma-separated list of origins allowed to call the API from a browser.
    frontend_origins: str = "http://localhost:3000"
    # The real website is always allowed, so a missing setting can't cut it off from its API.
    home_origin: str = "https://snapconvert.space"
    # Empty = in-memory fallback (fine for local dev with a single worker).
    redis_url: str = ""
    # Starts every key. Projects that share one Redis each need their own.
    redis_prefix: str = "snapconvert"
    # How many reverse proxies sit in front of the API. 0 = ignore X-Forwarded-For,
    # because without a trusted proxy any client can forge it.
    trusted_proxy_hops: int = 0
    # Render sets RENDER=true. Everything there arrives through Cloudflare, which names the real visitor.
    render: bool = False

    rate_limit_convert: int = 20  # documents per visitor per minute
    rate_limit_events: int = 60  # usage reports from a visitor's browser per minute
    spam_strikes: int = 20  # bad requests within 10 minutes before a visitor is blocked; 0 = never block
    surge_conversions: int = 120  # documents per minute from everyone together that trigger an alert

    max_upload_mb: int = 25  # the website shows this limit too: documentLimitMb in formats.ts
    max_jobs: int = 1  # documents converted at the same time; each needs up to about 400 MB of memory
    max_waiting: int = 12  # documents uploading, waiting or converting before the answer is "busy"
    max_visitor_jobs: int = 3
    convert_timeout: int = 90
    upload_timeout: int = 120
    soffice: str = "/usr/lib/libreoffice/program/soffice"
    sandbox_lib: str = "/usr/local/lib/nonet.so"

    telegram_bot_token: str = ""
    telegram_chat_id: str = ""
    telegram_thread_id: int | None = None
    alert_cooldown: int = 1800  # seconds before the same alert may be sent again
    notify_conversions: bool = True  # a Telegram message for each conversion
    notify_errors: bool = True  # ... for each visitor who got an error
    conversion_message_gap: int = 20  # seconds; conversions in between share one message
    error_message_gap: int = 60  # the same for errors and blocked spammers
    usage_report_hour: int = 1  # Cambodia time; last week's numbers are sent on Monday from this hour
    site_name: str = "SnapConvert"

    @property
    def listed_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.frontend_origins.split(",") if o.strip()]

    @property
    def origins(self) -> list[str]:
        return list(dict.fromkeys([*self.listed_origins, self.home_origin]))

    @property
    def is_live(self) -> bool:
        """False on a developer's computer, which must not send reports next to the real server's."""
        return self.render or any(
            urlsplit(o).hostname not in ("localhost", "127.0.0.1") for o in self.listed_origins
        )


settings = Settings()
