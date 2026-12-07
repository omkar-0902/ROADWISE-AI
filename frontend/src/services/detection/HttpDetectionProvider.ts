import { appConfig } from '../../config/appConfig';
import { normaliseBbox, type DetectionInput, type DetectionProvider, type DetectionResult } from './DetectionProvider';

interface BackendDetectItem {
  bbox: { x1: number; y1: number; x2: number; y2: number };
  confidence: number | null;
  area_percent: number;
  severity: 'low' | 'medium' | 'high';
}

interface BackendDetectResponse {
  has_pothole: boolean;
  detection_count: number;
  overall_severity: 'none' | 'low' | 'medium' | 'high';
  detections: BackendDetectItem[];
}

/**
 * HTTP adapter for the FastAPI /detect endpoint.
 * Normalises pixel {x1, y1, x2, y2} boxes to [0..1] {x, y, w, h} using normaliseBbox().
 */
export class HttpDetectionProvider implements DetectionProvider {
  readonly mode = 'http' as const;

  async detect(
    input: DetectionInput,
    onProgress?: (status: 'queued' | 'processing') => void,
    signal?: AbortSignal
  ): Promise<DetectionResult> {
    if (!appConfig.aiEndpointUrl) {
      throw new Error(
        'AI endpoint is not configured. Set VITE_API_BASE_URL or switch VITE_USE_MOCK=true.'
      );
    }

    onProgress?.('queued');
    const started = performance.now();
    const formData = new FormData();
    if (input.imageFile) {
      formData.append('file', input.imageFile);
    } else {
      throw new Error('An image file is required for direct /detect inference.');
    }

    onProgress?.('processing');
    const res = await fetch(appConfig.aiEndpointUrl, {
      method: 'POST',
      body: formData,
      signal,
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(String(errBody.detail ?? `Detection endpoint returned HTTP ${res.status}`));
    }

    const data = (await res.json()) as BackendDetectResponse;
    return {
      modelName: 'best.pt',
      modelVersion: '1.0',
      imageWidth: input.imageWidth,
      imageHeight: input.imageHeight,
      detections: (data.detections ?? []).map((det) => ({
        classLabel: 'pothole',
        confidence: det.confidence,
        bbox: normaliseBbox(det.bbox, input.imageWidth, input.imageHeight, 'xyxy_px'),
      })),
      durationMs: Math.max(1, Math.round(performance.now() - started)),
      raw: data,
    };
  }
}
