import os

ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower()
IS_PRODUCTION = ENVIRONMENT == "production"

ALLOWED_ORIGINS = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_URL", "http://localhost:5173").split(",")
    if origin.strip()
]

MIN_PASSWORD_LENGTH = 10
MAX_PASSWORD_BYTES = 72

# Number of reverse proxies in front of the API that append to X-Forwarded-For.
# 0 means the API is reached directly and the socket address is the client.
TRUSTED_PROXY_HOPS = int(os.getenv("TRUSTED_PROXY_HOPS", "0"))

RATE_LIMIT_STORAGE_URI = os.getenv("RATE_LIMIT_STORAGE_URI") or "memory://"
LOGIN_RATE_LIMIT = os.getenv("LOGIN_RATE_LIMIT", "60/minute")
LOGIN_FAILURE_LIMIT = os.getenv("LOGIN_FAILURE_LIMIT", "10/15 minutes")
