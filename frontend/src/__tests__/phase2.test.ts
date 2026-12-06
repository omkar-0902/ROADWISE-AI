import { describe, expect, it } from 'vitest';
import { MockDetectionProvider } from '../services/detection/MockDetectionProvider';
import { MockRepository } from '../services/repository/MockRepository';

describe('Phase 2 — MockDetectionProvider & Inspection Review Flow', () => {
  it('returns deterministic placeholder detections and handles empty/error/timeout states', async () => {
    const provider = new MockDetectionProvider();
    const res1 = await provider.detect({
      imageUrl: '/images/road/rw-02-pothole-inspection-960.jpg',
      imageWidth: 960,
      imageHeight: 720,
      inspectionId: 'ins-test-1',
    });
    expect(res1.modelName).toBe('Placeholder provider');
    expect(res1.detections.length).toBeGreaterThan(0);

    const empty = await provider.detect({
      imageUrl: '/images/road/rw-02-pothole-inspection-960.jpg',
      imageWidth: 960,
      imageHeight: 720,
      inspectionId: 'ins-test-2',
      simulateOutcome: 'empty',
    });
    expect(empty.detections).toEqual([]);

    await expect(
      provider.detect({
        imageUrl: '/images/road/rw-02-pothole-inspection-960.jpg',
        imageWidth: 960,
        imageHeight: 720,
        inspectionId: 'ins-test-3',
        simulateOutcome: 'error',
      })
    ).rejects.toThrow();

    await expect(
      provider.detect({
        imageUrl: '/images/road/rw-02-pothole-inspection-960.jpg',
        imageWidth: 960,
        imageHeight: 720,
        inspectionId: 'ins-test-4',
        simulateOutcome: 'timeout',
      })
    ).rejects.toThrow(/TIMEOUT:/);
  }, 10000);

  it('completes inspection creation -> detection -> review -> priority update -> startReview', async () => {
    const repo = new MockRepository(false);
    const inspectorCtx = {
      userId: 'usr-abc-fo1',
      organisationId: 'org-abc',
      role: 'field_inspector' as const,
    };
    const opsCtx = {
      userId: 'usr-abc-ops1',
      organisationId: 'org-abc',
      role: 'operations_manager' as const,
    };

    const created = await repo.createInspection(inspectorCtx, {
      roadId: 'road-01',
      imageUrl: '/images/road/rw-02-pothole-inspection-960.jpg',
      imageWidth: 960,
      imageHeight: 720,
      latitude: 12.972,
      longitude: 77.596,
      locationSource: 'manual_pin',
      inspectionDate: '2026-12-06',
      notes: 'Test pothole capture',
      severity: 'Moderate',
    });
    expect(created.inspection.status).toBe('New');

    const withRun = await repo.saveDetectionRun(
      inspectorCtx,
      created.inspection.id,
      {
        provider: 'mock',
        modelName: 'Placeholder provider',
        modelVersion: '0.0-mock',
        status: 'completed',
        durationMs: 900,
      },
      [{ classLabel: 'pothole', confidence: 0.88, bbox: { x: 0.2, y: 0.4, w: 0.2, h: 0.15 } }]
    );
    expect(withRun.detections).toHaveLength(1);

    await repo.updateDetectionReview(opsCtx, withRun.detections[0].id, 'confirm');
    const updated = await repo.updateReviewInputs(opsCtx, created.inspection.id, {
      severity: 'High',
      sensitivePlaces: ['school'],
    });
    expect(updated.priority?.score).toBeGreaterThanOrEqual(75);

    const underReview = await repo.startReview(opsCtx, created.inspection.id);
    expect(underReview.inspection.status).toBe('Under Review');
  });
});
