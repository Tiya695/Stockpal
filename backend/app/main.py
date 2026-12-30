import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.database import SessionLocal, init_db
from app.models import Product
from app.routes import (
    analytics,
    auth,
    distributor,
    insights,
    inventory,
    invoices,
    orders,
    products,
    simulation,
    smartcash,
    voice,
)
from app.schemas import HealthOut

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("stockpal")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    # Auto-bootstrap an empty deployment database (catalog + demo accounts if configured)
    try:
        db = SessionLocal()
        if db.query(Product).count() == 0:
            from seed import seed_database

            seed_database(db)
    except Exception as exc:
        logger.warning("Startup seed check skipped: %s", exc)
    finally:
        try:
            db.close()
        except Exception:
            pass
    yield


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(title="StockPal API", version="0.1.0", lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def safe_request_logging(request: Request, call_next):
        start = time.monotonic()
        response = await call_next(request)
        elapsed_ms = int((time.monotonic() - start) * 1000)
        # Never log Authorization headers, request bodies, phone numbers, or transcripts
        logger.info("%s %s -> %d (%dms)", request.method, request.url.path, response.status_code, elapsed_ms)
        return response

    @app.exception_handler(HTTPException)
    async def http_exception_handler(request: Request, exc: HTTPException):
        message = exc.detail if isinstance(exc.detail, str) else "Request failed"
        return JSONResponse(status_code=exc.status_code, content={"error": message})

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(request: Request, exc: RequestValidationError):
        first_err = exc.errors()[0] if exc.errors() else None
        if first_err:
            loc = ".".join(str(part) for part in first_err.get("loc", []) if part != "body")
            msg = first_err.get("msg", "Validation error")
            detail = f"{loc}: {msg}" if loc else msg
        else:
            detail = "Validation error"
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"error": detail},
        )

    @app.get("/health", response_model=HealthOut)
    def health():
        return HealthOut(status="ok")

    app.include_router(auth.router)
    app.include_router(products.router)
    app.include_router(inventory.router)
    app.include_router(voice.router)
    app.include_router(orders.router)
    app.include_router(invoices.router)
    app.include_router(analytics.router)
    app.include_router(smartcash.router)
    app.include_router(insights.router)
    app.include_router(distributor.router)
    app.include_router(simulation.router)

    return app


app = create_app()
