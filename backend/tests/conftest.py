import os
import sys
from pathlib import Path

# Tests must never reach a real Redis or Telegram chat, whatever the environment says.
for name in ("REDIS_URL", "TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"):
    os.environ[name] = ""
os.environ["FRONTEND_ORIGINS"] = "https://site.test"
sys.path.insert(0, str(Path(__file__).parent.parent))
