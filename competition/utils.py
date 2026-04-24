import logging
from datetime import datetime, timezone

logger = logging.getLogger(__name__)
handler = logging.FileHandler('backend.log')
formatter = logging.Formatter('%(asctime)s %(levelname)s %(message)s')
handler.setFormatter(formatter)
logger.addHandler(handler)
logger.setLevel(logging.INFO)


def log_action(action, user=None):
    """Logs an action to the file. Optional: include user info."""
    user_str = f"user={user}" if user else "user=anonymous"
    logger.info(f"{user_str} action={action}")


def now_utc():
    """Return current UTC time."""
    return datetime.now(timezone.utc)


def format_datetime(dt):
    """Return ISO 8601 formatted string."""
    return dt.isoformat()
