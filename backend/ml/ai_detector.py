import os
from typing import Any, Dict, List, Optional
import cv2
from ultralytics import YOLO

DEFAULT_CONF_THRESHOLD = 0.25
VALID_EXTS = (".jpg", ".jpeg", ".png", ".webp")


def _classify_severity(area_pct: float) -> str:
    if area_pct >= 8.0:
        return "high"
    if area_pct >= 2.0:
        return "medium"
    return "low"


class RoadwiseDetector:
    def __init__(self, model_path: str, conf_threshold: float = DEFAULT_CONF_THRESHOLD):
        if not os.path.exists(model_path):
            raise FileNotFoundError(f"Model file not found: {model_path}")
        self.model_path = model_path
        self.model_name = os.path.basename(model_path)
        self.conf_threshold = conf_threshold
        self.model = YOLO(model_path)

    def detect_image(
        self,
        image_path: str,
        output_dir: Optional[str] = None,
        conf_threshold: Optional[float] = None,
    ) -> Dict[str, Any]:
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Input image not found: {image_path}")

        img = cv2.imread(image_path)
        if img is None:
            raise ValueError(f"Failed to read image with OpenCV: {image_path}")

        img_h, img_w = img.shape[:2]
        frame_area = max(img_h * img_w, 1)

        conf_used = self.conf_threshold if conf_threshold is None else conf_threshold
        results = self.model.predict(image_path, conf=conf_used, verbose=False)
        result = results[0]

        annotated = img.copy()
        detections: List[Dict[str, Any]] = []

        for box in result.boxes:
            x1, y1, x2, y2 = [int(v) for v in box.xyxy[0].tolist()]
            conf = round(float(box.conf[0]), 4)
            cls_id = int(box.cls[0])
            label = str(result.names[cls_id])

            box_w = max(0, x2 - x1)
            box_h = max(0, y2 - y1)
            area_pct = round(((box_w * box_h) / frame_area) * 100, 2)
            severity = _classify_severity(area_pct)

            detections.append(
                {
                    "label": label,
                    "class_id": cls_id,
                    "confidence": conf,
                    "area_percent": area_pct,
                    "severity": severity,
                    "bbox": {"x1": x1, "y1": y1, "x2": x2, "y2": y2},
                }
            )

            caption = f"{label} {conf:.2f} ({severity})"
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

        severities = [d["severity"] for d in detections]
        if "high" in severities:
            overall_severity = "high"
        elif "medium" in severities:
            overall_severity = "medium"
        elif detections:
            overall_severity = "low"
        else:
            overall_severity = "none"

        annotated_path: Optional[str] = None
        if output_dir is not None:
            os.makedirs(output_dir, exist_ok=True)
            base_name = os.path.basename(image_path)
            annotated_path = os.path.join(output_dir, f"annotated_{base_name}")
            cv2.imwrite(annotated_path, annotated)

        return {
            "image": os.path.basename(image_path),
            "model": self.model_name,
            "conf_threshold": conf_used,
            "detection_count": len(detections),
            "has_pothole": len(detections) > 0,
            "overall_severity": overall_severity,
            "annotated_path": annotated_path,
            "detections": detections,
        }

    def detect_folder(
        self,
        input_dir: str,
        output_dir: Optional[str] = None,
        conf_threshold: Optional[float] = None,
    ) -> List[Dict[str, Any]]:
        if not os.path.isdir(input_dir):
            raise FileNotFoundError(f"Input directory not found: {input_dir}")

        files = [
            f for f in sorted(os.listdir(input_dir)) if f.lower().endswith(VALID_EXTS)
        ]
        batch_results: List[Dict[str, Any]] = []
        for fname in files:
            full_path = os.path.join(input_dir, fname)
            batch_results.append(
                self.detect_image(
                    full_path,
                    output_dir=output_dir,
                    conf_threshold=conf_threshold,
                )
            )
        return batch_results
