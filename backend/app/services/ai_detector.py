import hashlib
import importlib.util
import os
import threading
import time
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

import cv2

from app.core.config import BACKEND_ROOT, get_settings


class ModelNotLoadedError(RuntimeError):
    """Raised when the ML pothole detector weights/script are not loaded and mock is disabled."""


@dataclass(frozen=True)
class NormalizedBbox:
    x: float
    y: float
    w: float
    h: float

    def to_dict(self) -> dict[str, float]:
        return {"x": self.x, "y": self.y, "w": self.w, "h": self.h}


@dataclass(frozen=True)
class DetectedItem:
    class_label: str
    confidence: Optional[float]
    area_percent: float
    severity: str  # "low" | "medium" | "high"
    raw_bbox: dict[str, int]  # {"x1": int, "y1": int, "x2": int, "y2": int}
    bbox: NormalizedBbox  # normalized 0..1 {x, y, w, h}


@dataclass(frozen=True)
class DetectorOutcome:
    provider: str  # "ml" | "mock"
    model_name: str
    model_version: str
    status: str  # "completed" | "completed_empty"
    has_pothole: bool
    detection_count: int
    overall_severity: str  # "none" | "low" | "medium" | "high"
    detections: list[DetectedItem]
    duration_ms: int
    mock: bool = False
    annotated_image_url: Optional[str] = None
    raw_response: Optional[dict[str, Any]] = None


_detector_lock = threading.Lock()
_cached_detector: Any = None
_cached_model_name: Optional[str] = None
_cached_load_error: Optional[str] = None


def clamp01(value: float) -> float:
    return max(0.0, min(1.0, round(float(value), 4)))


def normalize_bbox(
    raw_bbox: Any,
    image_width: int,
    image_height: int,
    fmt: str = "auto",
) -> NormalizedBbox:
    """Normalize bbox from {x,y,w,h}, {x1,y1,x2,y2}, or [x1,y1,x2,y2] into 0..1 top-left."""
    w_img = max(1, image_width)
    h_img = max(1, image_height)

    if isinstance(raw_bbox, dict):
        if {"x", "y", "w", "h"}.issubset(raw_bbox.keys()):
            x, y, w, h = float(raw_bbox["x"]), float(raw_bbox["y"]), float(raw_bbox["w"]), float(raw_bbox["h"])
            if x > 1.0 or y > 1.0 or w > 1.0 or h > 1.0:
                x, y, w, h = x / w_img, y / h_img, w / w_img, h / h_img
            return NormalizedBbox(clamp01(x), clamp01(y), clamp01(w), clamp01(h))
        if {"x1", "y1", "x2", "y2"}.issubset(raw_bbox.keys()):
            x1, y1, x2, y2 = float(raw_bbox["x1"]), float(raw_bbox["y1"]), float(raw_bbox["x2"]), float(raw_bbox["y2"])
            if max(x1, y1, x2, y2) > 1.0:
                x1, y1, x2, y2 = x1 / w_img, y1 / h_img, x2 / w_img, y2 / h_img
            return NormalizedBbox(clamp01(x1), clamp01(y1), clamp01(x2 - x1), clamp01(y2 - y1))

    if isinstance(raw_bbox, (list, tuple)) and len(raw_bbox) == 4:
        a, b, c, d = (float(raw_bbox[0]), float(raw_bbox[1]), float(raw_bbox[2]), float(raw_bbox[3]))
        is_pixels = max(a, b, c, d) > 1.0
        if fmt == "xyxy" or (fmt == "auto" and c > a and d > b and is_pixels):
            if is_pixels:
                a, b, c, d = a / w_img, b / h_img, c / w_img, d / h_img
            return NormalizedBbox(clamp01(a), clamp01(b), clamp01(c - a), clamp01(d - b))
        if is_pixels:
            a, b, c, d = a / w_img, b / h_img, c / w_img, d / h_img
        return NormalizedBbox(clamp01(a), clamp01(b), clamp01(c), clamp01(d))

    raise ValueError(f"Unsupported bounding box format: {raw_bbox!r}")


def classify_area_severity(area_percent: float) -> str:
    if area_percent >= 8.0:
        return "high"
    if area_percent >= 2.0:
        return "medium"
    return "low"


def reset_detector() -> None:
    """Reset the singleton detector cache (used in tests)."""
    global _cached_detector, _cached_model_name, _cached_load_error
    with _detector_lock:
        _cached_detector = None
        _cached_model_name = None
        _cached_load_error = None


def load_detector(force_reload: bool = False) -> Optional[Any]:
    """Load RoadwiseDetector from ml/ai_detector.py + ml/best.pt once at startup."""
    global _cached_detector, _cached_model_name, _cached_load_error
    settings = get_settings()

    with _detector_lock:
        if _cached_detector is not None and not force_reload:
            return _cached_detector
        if _cached_load_error is not None and not force_reload:
            return None

        script_path = settings.resolved_detector_script_path
        weights_path = settings.resolved_model_weights_path

        if not script_path.is_file():
            _cached_detector = None
            _cached_model_name = None
            _cached_load_error = f"Detector script not found: {script_path}"
            return None

        if not weights_path.is_file():
            _cached_detector = None
            _cached_model_name = None
            _cached_load_error = f"Model weights not found: {weights_path}"
            return None

        try:
            yolo_cfg_dir = BACKEND_ROOT / ".ultralytics"
            yolo_cfg_dir.mkdir(parents=True, exist_ok=True)
            os.environ.setdefault("YOLO_CONFIG_DIR", str(yolo_cfg_dir))

            spec = importlib.util.spec_from_file_location("roadwise_ml_ai_detector", str(script_path))
            if spec is None or spec.loader is None:
                raise RuntimeError(f"Cannot load module spec from {script_path}")
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)

            if not hasattr(module, "RoadwiseDetector"):
                raise RuntimeError(f"{script_path.name} does not define RoadwiseDetector")

            detector = module.RoadwiseDetector(
                model_path=str(weights_path),
                conf_threshold=settings.ai_confidence_threshold,
            )
            _cached_detector = detector
            _cached_model_name = getattr(detector, "model_name", weights_path.name)
            _cached_load_error = None
            return _cached_detector
        except Exception as exc:
            _cached_detector = None
            _cached_model_name = None
            _cached_load_error = str(exc)
            return None


def get_detector_status() -> dict[str, Any]:
    settings = get_settings()
    return {
        "loaded": _cached_detector is not None,
        "model": _cached_model_name,
        "conf_threshold": settings.ai_confidence_threshold,
        "allow_mock_detector": settings.allow_mock_detector,
        "error": _cached_load_error,
    }


def _draw_annotated_copy(
    *,
    source_image_path: Path,
    dest_dir: Path,
    items: list[DetectedItem],
) -> Path:
    dest_dir.mkdir(parents=True, exist_ok=True)
    img = cv2.imread(str(source_image_path))
    if img is None:
        raise ValueError(f"Failed to read image with OpenCV: {source_image_path}")
    annotated = img.copy()
    for item in items:
        x1 = int(item.raw_bbox["x1"])
        y1 = int(item.raw_bbox["y1"])
        x2 = int(item.raw_bbox["x2"])
        y2 = int(item.raw_bbox["y2"])
        conf_txt = f"{item.confidence:.2f}" if item.confidence is not None else "manual"
        caption = f"{item.class_label} {conf_txt} ({item.severity})"
        cv2.rectangle(annotated, (x1, y1), (x2, y2), (0, 255, 0), 2)
        text_y = max(y1 - 10, 20)
        cv2.putText(
            annotated,
            caption,
            (x1, text_y),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            (0, 255, 0),
            2,
        )
    out_path = dest_dir / f"annotated_{uuid.uuid4().hex}.jpg"
    cv2.imwrite(str(out_path), annotated)
    return out_path


def _run_mock_detector(
    *,
    image_identifier: str,
    image_width: int,
    image_height: int,
    conf_threshold: float,
    image_path: Optional[Path] = None,
    annotated_output_dir: Optional[Path] = None,
    org_id: Optional[str] = None,
) -> DetectorOutcome:
    """Explicit opt-in mock detector (used ONLY when ALLOW_MOCK_DETECTOR=true)."""
    if "empty" in image_identifier.lower():
        annotated_url = None
        if annotated_output_dir is not None and org_id and image_path is not None and image_path.is_file():
            saved = _draw_annotated_copy(source_image_path=image_path, dest_dir=annotated_output_dir, items=[])
            annotated_url = f"/uploads/{org_id}/{saved.name}"
        return DetectorOutcome(
            provider="mock",
            model_name="mock",
            model_version="0.1-mock",
            status="completed_empty",
            has_pothole=False,
            detection_count=0,
            overall_severity="none",
            detections=[],
            duration_ms=10,
            mock=True,
            annotated_image_url=annotated_url,
            raw_response={"mock": True, "has_pothole": False, "detection_count": 0},
        )

    digest = hashlib.sha256(image_identifier.encode("utf-8")).digest()
    x1_norm = round(0.18 + (digest[0] / 255.0) * 0.30, 3)
    y1_norm = round(0.32 + (digest[1] / 255.0) * 0.25, 3)
    w1_norm = round(0.18 + (digest[2] / 255.0) * 0.14, 3)
    h1_norm = round(0.16 + (digest[3] / 255.0) * 0.12, 3)
    conf1 = round(min(0.99, max(conf_threshold, 0.55 + (digest[4] / 255.0) * 0.35)), 4)

    x1_px = int(x1_norm * image_width)
    y1_px = int(y1_norm * image_height)
    x2_px = int(min(1.0, x1_norm + w1_norm) * image_width)
    y2_px = int(min(1.0, y1_norm + h1_norm) * image_height)
    area_pct = round(w1_norm * h1_norm * 100.0, 2)
    sev = classify_area_severity(area_pct)

    item = DetectedItem(
        class_label="pothole",
        confidence=conf1,
        area_percent=area_pct,
        severity=sev,
        raw_bbox={"x1": x1_px, "y1": y1_px, "x2": x2_px, "y2": y2_px},
        bbox=NormalizedBbox(clamp01(x1_norm), clamp01(y1_norm), clamp01(w1_norm), clamp01(h1_norm)),
    )
    annotated_url = None
    if annotated_output_dir is not None and org_id and image_path is not None and image_path.is_file():
        saved = _draw_annotated_copy(source_image_path=image_path, dest_dir=annotated_output_dir, items=[item])
        annotated_url = f"/uploads/{org_id}/{saved.name}"

    return DetectorOutcome(
        provider="mock",
        model_name="mock",
        model_version="0.1-mock",
        status="completed",
        has_pothole=True,
        detection_count=1,
        overall_severity=sev,
        detections=[item],
        duration_ms=12,
        mock=True,
        annotated_image_url=annotated_url,
        raw_response={"mock": True, "has_pothole": True, "detection_count": 1, "overall_severity": sev},
    )


def run_pothole_detection(
    *,
    image_path: Optional[Path],
    image_identifier: str,
    image_width: int,
    image_height: int,
    annotated_output_dir: Optional[Path] = None,
    org_id: Optional[str] = None,
) -> DetectorOutcome:
    """
    Run AI pothole detection using the startup-loaded RoadwiseDetector (`ml/ai_detector.py` + `ml/best.pt`).
    Raises `ModelNotLoadedError` (HTTP 503) if the model is not loaded and `ALLOW_MOCK_DETECTOR` is false.
    """
    settings = get_settings()
    detector = _cached_detector or load_detector()

    if detector is None:
        if settings.allow_mock_detector:
            return _run_mock_detector(
                image_identifier=image_identifier,
                image_width=image_width,
                image_height=image_height,
                conf_threshold=settings.ai_confidence_threshold,
                image_path=image_path,
                annotated_output_dir=annotated_output_dir,
                org_id=org_id,
            )
        raise ModelNotLoadedError("model not loaded")

    if image_path is None or not image_path.is_file():
        if settings.allow_mock_detector:
            return _run_mock_detector(
                image_identifier=image_identifier,
                image_width=image_width,
                image_height=image_height,
                conf_threshold=settings.ai_confidence_threshold,
                image_path=image_path,
                annotated_output_dir=annotated_output_dir,
                org_id=org_id,
            )
        raise FileNotFoundError(f"Image file not found on disk: {image_identifier}")

    t0 = time.perf_counter()
    raw_result = detector.detect_image(
        str(image_path),
        output_dir=str(annotated_output_dir) if annotated_output_dir is not None else None,
        conf_threshold=settings.ai_confidence_threshold,
    )
    duration_ms = max(1, int((time.perf_counter() - t0) * 1000))

    items: list[DetectedItem] = []
    for entry in raw_result.get("detections", []):
        bbox_dict = entry["bbox"]
        raw_px = {
            "x1": int(bbox_dict["x1"]),
            "y1": int(bbox_dict["y1"]),
            "x2": int(bbox_dict["x2"]),
            "y2": int(bbox_dict["y2"]),
        }
        norm_bbox = normalize_bbox(raw_px, image_width, image_height, fmt="xyxy")
        area_pct = round(float(entry.get("area_percent", 0.0)), 2)
        sev = str(entry.get("severity") or classify_area_severity(area_pct)).lower()
        items.append(
            DetectedItem(
                class_label=str(entry.get("label") or "pothole"),
                confidence=round(float(entry["confidence"]), 4),
                area_percent=area_pct,
                severity=sev,
                raw_bbox=raw_px,
                bbox=norm_bbox,
            )
        )

    annotated_url: Optional[str] = None
    raw_annotated_path = raw_result.get("annotated_path")
    if raw_annotated_path and annotated_output_dir is not None and org_id:
        src_ann = Path(raw_annotated_path)
        if src_ann.is_file():
            unique_ann = annotated_output_dir / f"annotated_{uuid.uuid4().hex}.jpg"
            src_ann.replace(unique_ann)
            annotated_url = f"/uploads/{org_id}/{unique_ann.name}"

    overall_sev = str(raw_result.get("overall_severity", "none")).lower()
    has_pothole = bool(raw_result.get("has_pothole", len(items) > 0))
    det_count = int(raw_result.get("detection_count", len(items)))

    return DetectorOutcome(
        provider="ml",
        model_name=str(raw_result.get("model", _cached_model_name or "best.pt")),
        model_version="1.0",
        status="completed" if has_pothole else "completed_empty",
        has_pothole=has_pothole,
        detection_count=det_count,
        overall_severity=overall_sev,
        detections=items,
        duration_ms=duration_ms,
        mock=False,
        annotated_image_url=annotated_url,
        raw_response=raw_result,
    )
