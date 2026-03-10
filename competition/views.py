from .utils import log_action, now_utc

# Log an action
log_action("Server checked", user="alice")

# Get current UTC time
current_time = now_utc()
print(current_time)