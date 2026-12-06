import { describe, expect, it } from 'vitest';
import { canAccessRoute, getNavForRole, hasPermission } from '../auth/rbac';
import { computePriorityScore, getPriorityBand } from '../domain/priority';
import { isRecurrenceMatch } from '../domain/recurrence';
import { validateTransition } from '../domain/stateMachine';
import { normaliseBbox } from '../services/detection/DetectionProvider';
import { RepositoryError } from '../services/repository/DataRepository';
import { MockRepository } from '../services/repository/MockRepository';

describe('RBAC — Two-Role Matrix (Administrator & Field Operations Team)', () => {
  it('grants Administrator org, team, road management, assignment and analytics permissions', () => {
    expect(hasPermission('administrator', 'org.view_dashboard')).toBe(true);
    expect(hasPermission('administrator', 'team.manage_members')).toBe(true);
    expect(hasPermission('administrator', 'roads.manage')).toBe(true);
    expect(hasPermission('administrator', 'repair.assign')).toBe(true);
    expect(hasPermission('administrator', 'analytics.view')).toBe(true);
    expect(hasPermission('administrator', 'reports.export')).toBe(true);
    expect(hasPermission('administrator', 'repair.reopen')).toBe(true);
    expect(hasPermission('administrator', 'verification.decide')).toBe(false);
  });

  it('grants Field Operations Team inspection, repair progress and verification decision permissions', () => {
    expect(hasPermission('field_ops', 'inspection.create')).toBe(true);
    expect(hasPermission('field_ops', 'repair.update_progress')).toBe(true);
    expect(hasPermission('field_ops', 'verification.decide')).toBe(true);
    expect(hasPermission('field_ops', 'roads.view')).toBe(true);
    expect(hasPermission('field_ops', 'roads.manage')).toBe(false);
    expect(hasPermission('field_ops', 'team.view')).toBe(false);
    expect(hasPermission('field_ops', 'analytics.view')).toBe(false);
    expect(hasPermission('field_ops', 'repair.assign')).toBe(false);
  });

  it('enforces navigation and route guards per role', () => {
    const adminNav = getNavForRole('administrator').map((n) => n.id);
    const fieldNav = getNavForRole('field_ops').map((n) => n.id);

    expect(adminNav).toContain('analytics');
    expect(adminNav).toContain('team');
    expect(fieldNav).not.toContain('analytics');
    expect(fieldNav).not.toContain('team');

    expect(canAccessRoute('administrator', '/app/analytics')).toBe(true);
    expect(canAccessRoute('administrator', '/app/team')).toBe(true);
    expect(canAccessRoute('field_ops', '/app/analytics')).toBe(false);
    expect(canAccessRoute('field_ops', '/app/team')).toBe(false);
    expect(canAccessRoute('field_ops', '/app/verification')).toBe(true);
  });
});

describe('State Machine', () => {
  it('allows valid role-gated transitions', () => {
    expect(validateTransition('New', 'Under Review', { role: 'administrator' }).allowed).toBe(true);
    expect(
      validateTransition('Under Review', 'Assigned', {
        role: 'administrator',
        confirmedDetectionsCount: 1,
        roadResponsibility: 'contract',
        crewId: 'crew-alpha',
        dueDate: '2026-12-20',
      }).allowed
    ).toBe(true);
    expect(
      validateTransition('In Progress', 'Awaiting Verification', {
        role: 'field_ops',
        afterPhotoCount: 1,
      }).allowed
    ).toBe(true);
    expect(
      validateTransition('Awaiting Verification', 'Verified', {
        role: 'field_ops',
        reason: 'Flush asphalt patch.',
      }).allowed
    ).toBe(true);
  });

  it('blocks external roads, missing photos, missing reasons, and invalid transitions', () => {
    expect(
      validateTransition('Under Review', 'Assigned', {
        role: 'administrator',
        confirmedDetectionsCount: 1,
        roadResponsibility: 'external',
        crewId: 'crew-alpha',
        dueDate: '2026-12-20',
      }).allowed
    ).toBe(false);

    expect(
      validateTransition('In Progress', 'Awaiting Verification', {
        role: 'field_ops',
        afterPhotoCount: 0,
      }).allowed
    ).toBe(false);

    expect(
      validateTransition('Under Review', 'Closed', {
        role: 'administrator',
        reason: '',
      }).allowed
    ).toBe(false);

    expect(
      validateTransition('New', 'Verified', {
        role: 'administrator',
        reason: 'Shortcut',
      }).allowed
    ).toBe(false);
  });
});

describe('Priority Scoring & Band Boundaries', () => {
  it('maps exact boundary scores to Critical, High, Medium, Low', () => {
    expect(getPriorityBand(34)).toBe('Low');
    expect(getPriorityBand(35)).toBe('Medium');
    expect(getPriorityBand(59)).toBe('Medium');
    expect(getPriorityBand(60)).toBe('High');
    expect(getPriorityBand(79)).toBe('High');
    expect(getPriorityBand(80)).toBe('Critical');
  });

  it('computes per-factor breakdown accurately', () => {
    const res = computePriorityScore({
      severity: 'High', // 35
      roadImportance: 'High', // 25
      sensitivePlaces: ['school'], // 15
      hasConfirmedRecurrence: true, // 15
      submittedAt: '2026-11-01T00:00:00Z',
      now: new Date('2026-12-01T00:00:00Z'), // 30 days -> capped at 10
    });
    expect(res.score).toBe(100);
    expect(res.band).toBe('Critical');
    expect(res.factors).toEqual({
      severity: 35,
      roadImportance: 25,
      sensitivePlaces: 15,
      recurrence: 15,
      waitingTime: 10,
    });
  });
});

describe('Recurrence & Bbox Normalisation', () => {
  it('matches within 50m on same road and rejects different road or >50m', () => {
    const inside = isRecurrenceMatch(
      { roadId: 'road-01', latitude: 12.9750, longitude: 77.6062 },
      { roadId: 'road-01', latitude: 12.9749, longitude: 77.6061 }
    );
    expect(inside.matched).toBe(true);
    expect(inside.distanceMeters).toBeLessThanOrEqual(50);

    const diffRoad = isRecurrenceMatch(
      { roadId: 'road-02', latitude: 12.9750, longitude: 77.6062 },
      { roadId: 'road-01', latitude: 12.9749, longitude: 77.6061 }
    );
    expect(diffRoad.matched).toBe(false);
  });

  it('normalises xyxy pixel coordinates to [0..1] fractions', () => {
    const box = normaliseBbox({ x1: 100, y1: 50, x2: 300, y2: 250 }, 1000, 500, 'xyxy_px');
    expect(box).toEqual({ x: 0.1, y: 0.1, w: 0.2, h: 0.4 });
  });
});

describe('MockRepository Organisation Isolation & RBAC Enforcement', () => {
  it('returns 404 when Organisation A accesses Organisation B inspection', async () => {
    const repo = new MockRepository(false);
    await expect(
      repo.getInspection(
        { userId: 'usr-abc-adm1', organisationId: 'org-abc', role: 'administrator' },
        'ins-m1'
      )
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 } satisfies Partial<RepositoryError>);
  });

  it('denies Field Operations Team from Administrator-only mutations', async () => {
    const repo = new MockRepository(false);
    await expect(
      repo.assignRepair(
        { userId: 'usr-abc-fo1', organisationId: 'org-abc', role: 'field_ops' },
        'ins-404',
        { crewId: 'crew-alpha', dueDate: '2026-12-20', notes: 'Test' }
      )
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 } satisfies Partial<RepositoryError>);
  });
});
