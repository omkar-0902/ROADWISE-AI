# ROADWISE AI — AI Model Integration Boundary

> **Current Status:** `ml-model/README.md` confirms the real pothole detection model is **planned and not yet implemented**. The frontend integrates through a strict `DetectionProvider` adapter boundary so the real model can be swapped in without touching any UI screen.

---

## 1. Frontend Provider Interface (`src/services/detection/DetectionProvider.ts`)

```ts
export interface DetectionInput {
  imageFile?: File;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  inspectionId: string;
  metadata?: { roadCode?: string; latitude?: number; longitude?: number };
}

export interface NormalisedDetectionItem {
  classLabel: string;
  confidence: number | null; // 0..1
  bbox: { x: number; y: number; w: number; h: number }; // normalised 0..1 from top-left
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
```

---

## 2. Implementations
1. **`MockDetectionProvider`** (active default when `VITE_AI_PROVIDER=mock`):
   - Deterministic detections seeded by image filename/dimensions/URL hash.
   - Simulates realistic async transitions (`queued` → `processing` → `completed` / `completed_empty` / `failed` / `timed_out`) so all UI states are exercisable.
   - Returns `modelName: "Placeholder provider"`, `modelVersion: "0.0-mock"`, `isSample: true`.
   - **Mandatory UI Banner:** Every screen displaying its results renders a persistent banner:
     *"Development placeholder: these detections are sample data, not output from a real model."*
2. **`HttpDetectionProvider`** (stubbed, `VITE_AI_ENDPOINT` left **empty**):
   - Sends multipart/form-data or JSON to the configured backend endpoint when `VITE_AI_PROVIDER=http` and `VITE_AI_ENDPOINT` is set.
   - Normalises `xyxy` / `xywh` pixel or fraction coordinates into `0..1` top-left fractions via `normaliseBbox()`.

---

## 3. Non-Negotiable Rules
- AI results are **suggestions** for human review; never auto-confirm or auto-verify.
- Confidence is displayed to the model's precision, labelled `"model confidence"`, with **no** verdict colours (green/red).
- No-detection state displays: *"The model found no potholes in this image. This does not confirm the road is undamaged."* and offers **Add detection manually** or **Close**.
- A failed or timed-out provider **never** blocks saving the inspection; staff can continue with manual review.

---

## 4. Open Questions for ML / Backend Teammate
1. Accepted input formats (JPEG, PNG, WebP) and maximum file size / resolution?
2. Invocation method: HTTP REST endpoint (via FastAPI), local Python service, or client/server ONNX?
3. Exact JSON response schema?
4. Bounding-box format (`xyxy` vs `xywh`, absolute pixels vs normalised `0..1`)?
5. Confidence score range (`0..1` vs `0..100`) and default threshold?
6. Exact class label list (e.g. `pothole` only, or `crack`, `patch`, etc.)?
7. Does the model/service return a pre-rendered annotated image URL/base64, or only coordinates?
8. Typical inference latency and recommended request timeout?
9. Batch image support (needed for multi-photo inspections later)?
10. Does the model output severity? *(Currently assumed **NO**; `aiSuggestedSeverity` stays `null`.)*
11. Licence of the pretrained model weights and training dataset?

---

## 5. One-File Swap Checklist
When the real model endpoint is ready:
1. Set `VITE_AI_PROVIDER=http` and `VITE_AI_ENDPOINT=<your-endpoint>` in `.env`.
2. Update the response mapper in `src/services/detection/HttpDetectionProvider.ts` to match the teammate's JSON schema and call `normaliseBbox()`.
3. Verify the Model Info panel shows `"Connected"` and the placeholder banner disappears automatically.
