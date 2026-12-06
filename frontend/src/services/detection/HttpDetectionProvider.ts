import { appConfig } from '../../config/appConfig';
import type { DetectionInput, DetectionProvider, DetectionResult } from './DetectionProvider';

/**
 * HTTP adapter stub for the future FastAPI / ML inference endpoint.
 * VITE_AI_ENDPOINT is intentionally empty until the ML teammate supplies the contract.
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
        'AI endpoint is not configured. Set VITE_AI_ENDPOINT or switch VITE_AI_PROVIDER=mock.'
      );
    }

    onProgress?.('queued');
    const formData = new FormData();
    if (input.imageFile) {
      formData.append('file', input.imageFile);
    } else {
      formData.append('image_url', input.imageUrl);
    }
    formData.append('inspection_id', input.inspectionId);

    onProgress?.('processing');
    const res = await fetch(appConfig.aiEndpointUrl, {
      method: 'POST',
      body: formData,
      signal,
    });

    if (!res.ok) {
      throw new Error(`Detection endpoint returned HTTP ${res.status}`);
    }

    const data = await res.json();
    return data as DetectionResult;
  }
}
