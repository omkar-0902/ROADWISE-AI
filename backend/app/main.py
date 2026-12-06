from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.api.routes import inference
from app.core.config import get_settings
from app.core.database import get_db, init_db
from app.services.ai_detector import ModelNotLoadedError, load_detector


@asynccontextmanager
async def lifespan(app_instance: FastAPI):
    settings = get_settings()
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    if get_db not in app_instance.dependency_overrides:
        init_db()
    load_detector()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    settings.upload_path.mkdir(parents=True, exist_ok=True)

    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Multi-tenant B2B SaaS backend for ROADWISE AI road maintenance contractors.",
        lifespan=lifespan,
    )

    @app.exception_handler(ModelNotLoadedError)
    async def _model_not_loaded_handler(_request: Request, _exc: ModelNotLoadedError):
        return JSONResponse(status_code=503, content={"detail": "model not loaded"})

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(inference.router)
    app.include_router(api_router)
    app.mount("/uploads", StaticFiles(directory=str(settings.upload_path)), name="uploads")

    return app


app = create_app()
