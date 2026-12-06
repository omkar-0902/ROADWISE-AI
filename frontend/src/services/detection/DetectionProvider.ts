import type { NormalizedBbox } from '../../types/domain';

export interface DetectionInput {
  imageFile?: File;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  inspectionId: string;
  metadata?: {
    roadCode?: string;
    latitude?: number;
    longitude?: number;
  };
  /** Optional test simulation override for demoing empty/failed/timeout states */
  simulateOutcome?: 'auto' | 'empty' | 'error' | 'timeout';
}

export interface NormalisedDetectionItem {
  classLabel: string;
  confidence: number | null;
  bbox: NormalizedBbox;
}

export interface DetectionResult {
  modelName: string;
  modelVersion: string;
  imageWidth: number;
  imageHeight: number;
  detections: NormalisedDetectionItem[];
  annotatedImageUrl?: string;
  durationMs: number;
  raw?: unknown;
}

export interface DetectionProvider {
  readonly mode: 'mock' | 'http';
  detect(
    input: DetectionInput,
    onProgress?: (status: 'queued' | 'processing') => void,
    signal?: AbortSignal
  ): Promise<DetectionResult>;
}

/**
 * Normalises bounding boxes from pixel xyxy, pixel xywh, or fraction coordinates
 * into clamped [0..1] top-left { x, y, w, h } fractions.
 */
export function normaliseBbox(
  raw: { x1?: number; y1?: number; x2?: number; y2?: number; x?: number; y?: number; w?: number; h?: number },
  imageWidth: number,
  imageHeight: number,
  format: 'xyxy_px' | 'xywh_px' | 'xywh_norm' = 'xywh_norm'
): NormalizedBbox {
  const clamp = (v: number) => Math.max(0, Math.min(1, Number(v.toFixed(4))));

  if (format === 'xyxy_px' && imageWidth > 0 && imageHeight > 0) {
    const x1 = raw.x1 ?? 0;
    const y1 = raw.y1 ?? 0;
    const x2 = raw.x2 ?? x1;
    const y2 = raw.y2 ?? y1;
    return {
      x: clamp(x1 / imageWidth),
      y: clamp(y1 / imageHeight),
      w: clamp((x2 - x1) / imageWidth),
      h: clamp((y2 - y1) / imageHeight),
    };
  }

  if (format === 'xywh_px' && imageWidth > 0 && imageHeight > 0) {
    return {
      x: clamp((raw.x ?? 0) / imageWidth),
      y: clamp((raw.y ?? 0) / imageHeight),
      w: clamp((raw.w ?? 0) / imageWidth),
      h: clamp((raw.h ?? 0) / imageHeight),
    };
  }

  return {
    x: clamp(raw.x ?? 0),
    y: clamp(raw.y ?? 0),
    w: clamp(raw.w ?? 0),
    h: clamp(raw.h ?? 0),
  };
}
