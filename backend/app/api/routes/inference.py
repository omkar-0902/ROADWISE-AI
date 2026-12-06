import io
import tempfile
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile, status
from fastapi.responses import JSONResponse
from PIL import Image, UnidentifiedImageError

from app.core.config import get_settings
from app.schemas.inspections import DetectEndpointItemOut, DetectEndpointResponse
from app.services.ai_detector import get_detector_status, run_pothole_detection


router = APIRouter(tags=["inference"])

ALLOWED_EXTENSIONS = (".jpg", ".jpeg", ".png", ".webp")
ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/jpg", "image/png", "image/webp"}
ALLOWED_PIL_FORMATS = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}


@router.get("/health")
def health_check():
    status_info = get_detector_status()
    if status_info["loaded"]:
        return {
            "status": "ok",
            "model": status_info["model"],
            "conf_threshold": status_info["conf_threshold"],
        }
    if status_info["allow_mock_detector"]:
        return {
            "status": "ok",
            "model": "mock",
            "conf_threshold": status_info["conf_threshold"],
            "mock": True,
        }
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail="model not loaded",
    )


@router.post(
    "/detect",
    response_model=DetectEndpointResponse,
)
async def detect_potholes_endpoint(file: UploadFile = File(...)):
    settings = get_settings()
    filename = (file.filename or "").strip()
    ext = Path(filename).suffix.lower()
    content_type = (file.content_type or "").lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Allowed formats: .jpg, .jpeg, .png, .webp.",
        )

    if content_type and content_type not in ALLOWED_CONTENT_TYPES and content_type != "application/octet-stream":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type '{content_type}'. Allowed formats: .jpg, .jpeg, .png, .webp.",
        )

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_bytes} bytes.",
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.verify()
        with Image.open(io.BytesIO(raw_bytes)) as img2:
            pil_format = (img2.format or "").upper()
            if pil_format not in ALLOWED_PIL_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Unsupported image format. Allowed formats: .jpg, .jpeg, .png, .webp.",
                )
            width, height = img2.size
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file.",
        ) from exc

    tmp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(raw_bytes)
            tmp_path = Path(tmp.name)

        outcome = run_pothole_detection(
            image_path=tmp_path,
            image_identifier=filename or tmp_path.name,
            image_width=width,
            image_height=height,
        )
    finally:
        if tmp_path is not None and tmp_path.exists():
            tmp_path.unlink(missing_ok=True)

    payload = DetectEndpointResponse(
        has_pothole=outcome.has_pothole,
        detection_count=outcome.detection_count,
        overall_severity=outcome.overall_severity,
        detections=[
            DetectEndpointItemOut(
                bbox=item.raw_bbox,
                confidence=item.confidence,
                area_percent=item.area_percent,
                severity=item.severity,
            )
            for item in outcome.detections
        ],
    )
    if outcome.mock:
        data = payload.model_dump()
        data["mock"] = True
        return JSONResponse(content=data)
    return payload
