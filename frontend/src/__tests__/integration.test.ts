import { afterEach, describe, expect, it, vi } from 'vitest';
import { appConfig, resolveMediaUrl } from '../config/appConfig';
import { HttpDetectionProvider } from '../services/detection/HttpDetectionProvider';
import { HttpRepository } from '../services/repository/HttpRepository';
import {
  mapAnalyticsSummary,
  mapInspectionEnriched,
  mapInvitation,
  normaliseSeverity,
  toBackendDetectionSeverity,
  toBackendSortBy,
} from '../services/repository/mappers';

describe('Backend integration mappers & media resolution', () => {
  it('normalises backend severity and sort fields accurately', () => {
    expect(normaliseSeverity('high')).toBe('High');
    expect(normaliseSeverity('High')).toBe('High');
    expect(normaliseSeverity('medium')).toBe('Moderate');
    expect(normaliseSeverity('moderate')).toBe('Moderate');
    expect(normaliseSeverity('low')).toBe('Low');
    expect(normaliseSeverity(null)).toBeNull();

    expect(toBackendDetectionSeverity('High')).toBe('high');
    expect(toBackendDetectionSeverity('Moderate')).toBe('medium');
    expect(toBackendDetectionSeverity('Low')).toBe('low');

    expect(toBackendSortBy('inspectionDate')).toBe('inspection_date');
    expect(toBackendSortBy('priorityScore')).toBe('priority_score');
    expect(toBackendSortBy('severity')).toBe('severity');
  });

  it('maps embedded submitter, crew, recurrence_flags, and analytics summary', () => {
    const mapped = mapInspectionEnriched({
      inspection: {
        id: 'ins-1',
        org_id: 'org-1',
        code: 'INSP-101',
        image_url: '/uploads/org-1/photo.jpg?exp=100&sig=abc',
        annotated_image_url: '/uploads/org-1/ann.jpg?exp=100&sig=abc',
        image_width: 1280,
        image_height: 720,
        latitude: 12.97,
        longitude: 77.6,
        location_source: 'gps',
        road_id: 'road-1',
        inspection_date: '2026-12-06',
        notes: 'Wheel-path crater',
        submitted_by: 'u-1',
        submitted_at: '2026-12-06T09:00:00Z',
        status: 'Assigned',
        severity: 'High',
        ai_suggested_severity: 'medium',
        sensitive_places: ['school'],
        is_sample: false,
      },
      road: {
        id: 'road-1',
        org_id: 'org-1',
        code: 'SEG-01',
        name: 'MG Road',
        responsibility_type: 'client_owned',
        road_importance: 'High',
        is_sample: false,
      },
      submitter: { id: 'u-1', name: 'Rohan', role: 'field_inspector' },
      crew: { id: 'crew-1', name: 'Crew Alpha' },
      detections: [
        {
          id: 'det-1',
          org_id: 'org-1',
          inspection_id: 'ins-1',
          source: 'ai',
          class_label: 'pothole',
          confidence: 0.91,
          area_percent: 4.5,
          severity: 'high',
          bbox: { x: 0.1, y: 0.2, w: 0.3, h: 0.2 },
          review_status: 'confirmed',
          is_sample: false,
        },
      ],
      recurrence_flags: [
        {
          id: 'rec-1',
          org_id: 'org-1',
          new_inspection_id: 'ins-1',
          prior_inspection_id: 'ins-0',
          prior_repair_task_id: 'rep-0',
          road_id: 'road-1',
          distance_meters: 14.2,
          status: 'pending',
          created_at: '2026-12-06T09:05:00Z',
          prior_inspection_code: 'INSP-088',
          prior_repair_status: 'Verified',
          road_code: 'SEG-01',
          is_sample: false,
        },
      ],
      is_overdue: true,
    });

    expect(mapped.inspection.severity).toBe('High');
    expect(mapped.inspection.aiSuggestedSeverity).toBe('Moderate');
    expect(mapped.submitter).toEqual({ id: 'u-1', name: 'Rohan', role: 'field_inspector' });
    expect(mapped.crew).toEqual({ id: 'crew-1', name: 'Crew Alpha' });
    expect(mapped.detections[0].severity).toBe('High');
    expect(mapped.recurrenceFlags[0].priorInspectionCode).toBe('INSP-088');
    expect(mapped.isOverdue).toBe(true);

    const summary = mapAnalyticsSummary({
      org_id: 'org-1',
      total_inspections: 12,
      by_status: { New: 3, Assigned: 4 },
      by_priority_band: { Critical: 2 },
      by_verification_outcome: { Verified: 5, 'Needs Rework': 1 },
      by_detection_review_status: { confirmed: 8, pending: 2, rejected: 1 },
      high_or_critical_count: 5,
      pending_repairs_count: 4,
      overdue_repairs_count: 1,
      awaiting_verification_count: 2,
      verified_count: 5,
      pending_recurrence_flags: 1,
      confirmed_recurrence_flags: 1,
      possible_recurrence_cases: 2,
    });

    expect(summary.byVerificationOutcome).toEqual({ Verified: 5, 'Needs Rework': 1 });
    expect(summary.byDetectionReviewStatus).toEqual({ confirmed: 8, pending: 2, rejected: 1 });

    const inv = mapInvitation({
      id: 'inv-1',
      org_id: 'org-1',
      email: 'new@abc.in',
      role: 'field_inspector',
      token: 'tok-xyz',
      invite_url: '/accept-invite?token=tok-xyz',
      created_by: 'u-1',
      created_at: '2026-12-06T09:00:00Z',
      is_sample: false,
    });
    expect(inv.inviteUrl).toBe('/accept-invite?token=tok-xyz');
  });

  it('prefixes backend signed /uploads/ URLs while leaving static /images/ paths untouched', () => {
    expect(resolveMediaUrl('/images/road/rw-02-pothole-inspection-960.jpg')).toBe(
      '/images/road/rw-02-pothole-inspection-960.jpg'
    );
    expect(resolveMediaUrl('/uploads/org-1/test.jpg?exp=123&sig=abc')).toBe(
      `${appConfig.apiBaseUrl}/uploads/org-1/test.jpg?exp=123&sig=abc`
    );
    expect(resolveMediaUrl('blob:http://localhost:5173/123')).toBe('blob:http://localhost:5173/123');
  });
});

describe('HttpDetectionProvider & HttpRepository HTTP wiring', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalises pixel xyxy boxes from /detect using normaliseBbox', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          has_pothole: true,
          detection_count: 1,
          overall_severity: 'high',
          detections: [
            {
              bbox: { x1: 100, y1: 100, x2: 500, y2: 300 },
              confidence: 0.92,
              area_percent: 6.2,
              severity: 'high',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const provider = new HttpDetectionProvider();
    const file = new File(['abc'], 'pothole.jpg', { type: 'image/jpeg' });
    const res = await provider.detect({
      imageUrl: '/uploads/org/pothole.jpg',
      imageFile: file,
      imageWidth: 1000,
      imageHeight: 500,
      inspectionId: 'ins-1',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.detections[0].bbox).toEqual({ x: 0.1, y: 0.2, w: 0.4, h: 0.4 });
    expect(res.detections[0].confidence).toBe(0.92);
  });

  it('sends role on /login, restores via /auth/me, handles 403/401 with no token, and triggers unauthorizedHandler', async () => {
    const calls: Array<{ url: string; method: string; authHeader: string | null; body: string | null }> = [];
    let force401 = false;

    const userPayload = {
      id: 'u-1',
      org_id: 'org-1',
      name: 'Owner',
      email: 'owner@abcinfra.in',
      role: 'owner',
      status: 'active',
      last_active_at: '2026-12-06T00:00:00Z',
      avatar_initials: 'OW',
      is_sample: false,
    };
    const orgPayload = {
      id: 'org-1',
      name: 'ABC',
      region: 'BLR',
      created_at: '2026-01-01T00:00:00Z',
      is_sample: false,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      const bodyStr = typeof init?.body === 'string' ? init.body : null;
      calls.push({
        url,
        method: init?.method ?? 'GET',
        authHeader: headers.get('Authorization'),
        body: bodyStr,
      });

      if (force401) {
        return new Response(JSON.stringify({ detail: 'Token expired' }), { status: 401 });
      }
      if (url.endsWith('/api/v1/auth/login')) {
        const parsed = bodyStr ? (JSON.parse(bodyStr) as { role?: string }) : {};
        if (parsed.role && parsed.role !== 'owner') {
          return new Response(
            JSON.stringify({ detail: `Selected role '${parsed.role}' does not match this account's role ('owner').` }),
            { status: 403 }
          );
        }
        return new Response(
          JSON.stringify({
            access_token: 'jwt-token-123',
            user: userPayload,
            organisation: orgPayload,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/v1/auth/me')) {
        return new Response(
          JSON.stringify({
            access_token: 'jwt-token-refreshed',
            user: userPayload,
            organisation: orgPayload,
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/api/v1/repairs/workspace') || url.includes('/activity')) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/api/v1/team/crews/crew-1')) {
        return new Response(
          JSON.stringify({
            id: 'crew-1',
            org_id: 'org-1',
            name: 'Crew Alpha Updated',
            member_ids: ['u-3'],
            created_at: '2026-12-06T00:00:00Z',
            is_sample: false,
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/v1/inspections')) {
        return new Response(JSON.stringify({ items: [], total: 0, page: 1, page_size: 20 }), {
          status: 200,
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const repo = new HttpRepository('http://localhost:8000');
    const onUnauthorized = vi.fn();
    repo.setUnauthorizedHandler(onUnauthorized);

    // Mismatched role -> 403 and no token stored
    await expect(repo.login('owner@abcinfra.in', 'Password123!', 'admin')).rejects.toMatchObject({
      status: 403,
    });
    expect(repo.getAccessToken()).toBeNull();

    // Matching role -> POST /login then GET /auth/me
    const session = await repo.login('owner@abcinfra.in', 'Password123!', 'owner');
    expect(session.accessToken).toBe('jwt-token-refreshed');
    expect(repo.getAccessToken()).toBe('jwt-token-refreshed');
    expect(calls[1].url).toBe('http://localhost:8000/api/v1/auth/login');
    expect(calls[1].body).toContain('"role":"owner"');
    expect(calls[2].url).toBe('http://localhost:8000/api/v1/auth/me');
    expect(calls[2].authHeader).toBe('Bearer jwt-token-123');

    const ctx = { userId: 'u-1', organisationId: 'org-1', role: 'owner' as const };
    await repo.listInspections(ctx, { sortBy: 'inspectionDate', sortDir: 'asc' });
    await repo.listRepairs(ctx);
    await repo.listActivity(ctx, 'ins-1');
    await repo.upsertCrew(ctx, { id: 'crew-1', name: 'Crew Alpha Updated', memberIds: ['u-3'] });

    expect(calls[3].url).toContain('sort_by=inspection_date&sort_dir=asc');
    expect(calls[3].authHeader).toBe('Bearer jwt-token-refreshed');
    expect(calls[4].url).toBe('http://localhost:8000/api/v1/repairs/workspace');
    expect(calls[5].url).toBe('http://localhost:8000/api/v1/inspections/ins-1/activity');
    expect(calls[6].url).toBe('http://localhost:8000/api/v1/team/crews/crew-1');
    expect(calls[6].method).toBe('PATCH');

    force401 = true;
    await expect(repo.listRepairs(ctx)).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(repo.getAccessToken()).toBeNull();
  });
});
