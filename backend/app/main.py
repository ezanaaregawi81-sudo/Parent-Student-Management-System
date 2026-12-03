import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.auth_utils import limiter
from app.config import ALLOWED_ORIGINS, ENVIRONMENT
from app.database import Base, SessionLocal, engine
from app.routers import admin, auth, parent, student, teacher


@asynccontextmanager
async def lifespan(app: FastAPI):
    if ENVIRONMENT == "production":
        if engine.url.get_backend_name() != "postgresql":
            raise RuntimeError("Production deployments must use a persistent PostgreSQL database.")
        if not os.getenv("FRONTEND_URL"):
            raise RuntimeError("FRONTEND_URL must be configured in production.")
        if any(not origin.startswith("https://") for origin in ALLOWED_ORIGINS):
            raise RuntimeError("Production FRONTEND_URL origins must use HTTPS.")
        if os.getenv("SEED_ON_STARTUP", "false").lower() == "true":
            raise RuntimeError("SEED_ON_STARTUP must not be enabled in production.")
    else:
        # Local databases are created from the models; production uses Alembic.
        Base.metadata.create_all(bind=engine)

    if os.getenv("SEED_ON_STARTUP", "false").lower() == "true":
        from app.seed_data import seed_data

        db = SessionLocal()
        try:
            seed_data(db)
        finally:
            db.close()

    yield


app = FastAPI(
    title="School Management System API",
    description="Parent & Student Portal Backend API with Role-Based Access Control",
    version="1.1.0",
    lifespan=lifespan,
    docs_url=None if ENVIRONMENT == "production" else "/docs",
    redoc_url=None if ENVIRONMENT == "production" else "/redoc",
    openapi_url=None if ENVIRONMENT == "production" else "/openapi.json",
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
)

app.include_router(auth.router)
app.include_router(parent.router)
app.include_router(teacher.router)
app.include_router(admin.router)
app.include_router(student.router)


@app.get("/")
@app.head("/")
def read_root():
    return {
        "app": "School Management System API",
        "status": "running",
        "docs": "/docs" if ENVIRONMENT != "production" else None,
    }


@app.get("/api/health")
def health_check():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as exc:
        raise HTTPException(status_code=503, detail="Database is unavailable.") from exc
    return {"status": "ok", "database": "connected"}
