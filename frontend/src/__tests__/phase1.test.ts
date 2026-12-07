import { describe, expect, it } from 'vitest';
import {
  ALL_ROLES,
  canAccessRoute,
  getNavForRole,
  hasPermission,
  isManagementRole,
} from '../auth/rbac';
import { computePriorityScore, getPriorityBand } from '../domain/priority';
import { isRecurrenceMatch } from '../domain/recurrence';
import { validateTransition } from '../domain/stateMachine';
import { normaliseBbox } from '../services/detection/DetectionProvider';
import { RepositoryError } from '../services/repository/DataRepository';
import { MockRepository } from '../services/repository/MockRepository';
import type { InspectionStatus } from '../types/domain';

describe('RBAC — Six-Role Matrix', () => {
  it('supports all 6 backend roles with management helpers', () => {
    expect(ALL_ROLES).toEqual([
      'owner',
      'admin',
      'operations_manager',
      'field_inspector',
      'maintenance_crew',
      'verification_officer',
    ]);
    expect(isManagementRole('owner')).toBe(true);
    expect(isManagementRole('admin')).toBe(true);
    expect(isManagementRole('operations_manager')).toBe(true);
    expect(isManagementRole('field_inspector')).toBe(false);
    expect(isManagementRole('maintenance_crew')).toBe(false);
    expect(isManagementRole('verification_officer')).toBe(false);
  });

  it('grants management roles team, road, repair assignment, and analytics permissions', () => {
    expect(hasPermission('owner', 'org.view_dashboard')).toBe(true);
    expect(hasPermission('owner', 'team.manage_admins')).toBe(true);
    expect(hasPermission('admin', 'team.manage_members')).toBe(true);
    expect(hasPermission('admin', 'team.manage_admins')).toBe(false);
    expect(hasPermission('operations_manager', 'roads.manage')).toBe(true);
    expect(hasPermission('operations_manager', 'repair.assign')).toBe(true);
    expect(hasPermission('operations_manager', 'analytics.view')).toBe(true);
    expect(hasPermission('operations_manager', 'reports.export')).toBe(true);
    expect(hasPermission('operations_manager', 'repair.reopen')).toBe(true);
    expect(hasPermission('operations_manager', 'verification.decide')).toBe(false);
  });

  it('scopes field_inspector, maintenance_crew, and verification_officer strictly', () => {
    expect(hasPermission('field_inspector', 'inspection.create')).toBe(true);
    expect(hasPermission('field_inspector', 'detection.run')).toBe(true);
    expect(hasPermission('field_inspector', 'repair.assign')).toBe(false);
    expect(hasPermission('field_inspector', 'verification.decide')).toBe(false);

    expect(hasPermission('maintenance_crew', 'repair.view_assigned')).toBe(true);
    expect(hasPermission('maintenance_crew', 'repair.update_progress')).toBe(true);
    expect(hasPermission('maintenance_crew', 'inspection.create')).toBe(false);
    expect(hasPermission('maintenance_crew', 'verification.decide')).toBe(false);

    expect(hasPermission('verification_officer', 'verification.view_queue')).toBe(true);
    expect(hasPermission('verification_officer', 'verification.decide')).toBe(true);
    expect(hasPermission('verification_officer', 'repair.update_progress')).toBe(false);
    expect(hasPermission('verification_officer', 'roads.manage')).toBe(false);
  });

  it('enforces navigation and route guards per role', () => {
    const opsNav = getNavForRole('operations_manager').map((n) => n.id);
    const inspectorNav = getNavForRole('field_inspector').map((n) => n.id);
    const crewNav = getNavForRole('maintenance_crew').map((n) => n.id);
    const verifierNav = getNavForRole('verification_officer').map((n) => n.id);

    expect(opsNav).toContain('analytics');
    expect(opsNav).toContain('team');
    expect(inspectorNav).not.toContain('analytics');
    expect(inspectorNav).not.toContain('team');
    expect(crewNav).toContain('repairs');
    expect(verifierNav).toContain('verification');

    expect(canAccessRoute('operations_manager', '/app/analytics')).toBe(true);
    expect(canAccessRoute('admin', '/app/team')).toBe(true);
    expect(canAccessRoute('field_inspector', '/app/analytics')).toBe(false);
    expect(canAccessRoute('field_inspector', '/app/team')).toBe(false);
    expect(canAccessRoute('maintenance_crew', '/app/repairs')).toBe(true);
    expect(canAccessRoute('maintenance_crew', '/app/verification')).toBe(false);
    expect(canAccessRoute('verification_officer', '/app/verification')).toBe(true);
  });
});

describe('State Machine', () => {
  it('allows valid role-gated transitions and excludes Closed', () => {
    expect(validateTransition('New', 'Under Review', { role: 'operations_manager' }).allowed).toBe(
      true
    );
    expect(
      validateTransition('Under Review', 'Assigned', {
        role: 'operations_manager',
        confirmedDetectionsCount: 1,
        roadResponsibility: 'contract',
        crewId: 'crew-alpha',
        dueDate: '2026-12-20',
      }).allowed
    ).toBe(true);
    expect(
      validateTransition('In Progress', 'Awaiting Verification', {
        role: 'maintenance_crew',
        afterPhotoCount: 1,
      }).allowed
    ).toBe(true);
    expect(
      validateTransition('Awaiting Verification', 'Verified', {
        role: 'verification_officer',
        reason: 'Flush asphalt patch.',
      }).allowed
    ).toBe(true);
  });

  it('blocks external roads, missing photos, removed Closed status, and invalid transitions', () => {
    expect(
      validateTransition('Under Review', 'Assigned', {
        role: 'operations_manager',
        confirmedDetectionsCount: 1,
        roadResponsibility: 'external',
        crewId: 'crew-alpha',
        dueDate: '2026-12-20',
      }).allowed
    ).toBe(false);

    expect(
      validateTransition('In Progress', 'Awaiting Verification', {
        role: 'maintenance_crew',
        afterPhotoCount: 0,
      }).allowed
    ).toBe(false);

    expect(
      validateTransition('Under Review', 'Closed' as InspectionStatus, {
        role: 'owner',
        reason: 'Unsupported closed status',
      }).allowed
    ).toBe(false);

    expect(
      validateTransition('New', 'Verified', {
        role: 'admin',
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
      { roadId: 'road-01', latitude: 12.975, longitude: 77.6062 },
      { roadId: 'road-01', latitude: 12.9749, longitude: 77.6061 }
    );
    expect(inside.matched).toBe(true);
    expect(inside.distanceMeters).toBeLessThanOrEqual(50);

    const diffRoad = isRecurrenceMatch(
      { roadId: 'road-02', latitude: 12.975, longitude: 77.6062 },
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
        { userId: 'usr-abc-adm1', organisationId: 'org-abc', role: 'owner' },
        'ins-m1'
      )
    ).rejects.toMatchObject({ code: 'NOT_FOUND', status: 404 } satisfies Partial<RepositoryError>);
  });

  it('denies field_inspector from management-only repair assignment', async () => {
    const repo = new MockRepository(false);
    await expect(
      repo.assignRepair(
        { userId: 'usr-abc-fo1', organisationId: 'org-abc', role: 'field_inspector' },
        'ins-404',
        { crewId: 'crew-alpha', dueDate: '2026-12-20', notes: 'Test' }
      )
    ).rejects.toMatchObject({ code: 'FORBIDDEN', status: 403 } satisfies Partial<RepositoryError>);
  });
});
