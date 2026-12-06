import type { DetectionInput, DetectionProvider, DetectionResult } from './DetectionProvider';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = globalThis.setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        globalThis.clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true }
    );
  });
}

/**
 * Deterministic development placeholder provider.
 * Always produces sample detections seeded by image metadata/hash and must be
 * accompanied in the UI by the mandatory placeholder banner.
 */
export class MockDetectionProvider implements DetectionProvider {
  readonly mode = 'mock' as const;

  async detect(
    input: DetectionInput,
    onProgress?: (status: 'queued' | 'processing') => void,
    signal?: AbortSignal
  ): Promise<DetectionResult> {
    const start = performance.now();
    onProgress?.('queued');
    await sleep(450, signal);

    onProgress?.('processing');
    await sleep(1100, signal);

    if (input.simulateOutcome === 'error') {
      throw new Error('Placeholder detection service simulated an unavailable error.');
    }
    if (input.simulateOutcome === 'timeout') {
      throw new Error('TIMEOUT: Detection request exceeded configured timeout.');
    }
    if (input.simulateOutcome === 'empty') {
      return {
        modelName: 'Placeholder provider',
        modelVersion: '0.0-mock',
        imageWidth: input.imageWidth,
        imageHeight: input.imageHeight,
        detections: [],
        durationMs: Math.round(performance.now() - start),
        raw: { simulated: true, outcome: 'empty' },
      };
    }

    const seedKey = `${input.imageFile?.name ?? input.imageUrl}-${input.imageWidth}x${input.imageHeight}`;
    const seed = hashString(seedKey);
    const count = (seed % 3) + 1; // 1 to 3 deterministic boxes

    const detections = Array.from({ length: count }, (_, idx) => {
      const s = hashString(`${seedKey}-${idx}`);
      const x = 0.16 + ((s % 45) / 100);
      const y = 0.38 + (((s >> 4) % 30) / 100);
      const w = 0.14 + (((s >> 8) % 16) / 100);
      const h = 0.11 + (((s >> 12) % 14) / 100);
      const conf = 0.72 + (((s >> 16) % 24) / 100);

      return {
        classLabel: 'pothole',
        confidence: Number(Math.min(0.97, conf).toFixed(2)),
        bbox: {
          x: Number(Math.min(0.78, x).toFixed(3)),
          y: Number(Math.min(0.78, y).toFixed(3)),
          w: Number(Math.min(0.32, w).toFixed(3)),
          h: Number(Math.min(0.28, h).toFixed(3)),
        },
      };
    });

    return {
      modelName: 'Placeholder provider',
      modelVersion: '0.0-mock',
      imageWidth: input.imageWidth,
      imageHeight: input.imageHeight,
      detections,
      durationMs: Math.round(performance.now() - start),
      raw: { simulated: true, seed, count },
    };
  }
}
