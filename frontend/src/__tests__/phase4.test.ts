import { describe, expect, it } from 'vitest';
import { MockRepository } from '../services/repository/MockRepository';

describe('Phase 4 — Recurrence, Team, Roads & Settings', () => {
  const ownerCtx = {
    userId: 'usr-abc-adm1',
    organisationId: 'org-abc',
    role: 'owner' as const,
  };
  const opsCtx = {
    userId: 'usr-abc-ops1',
    organisationId: 'org-abc',
    role: 'operations_manager' as const,
  };
  const inspectorCtx = {
    userId: 'usr-abc-fo1',
    organisationId: 'org-abc',
    role: 'field_inspector' as const,
  };

  it('confirms recurrence flag and adds +15 points to priority', async () => {
    const repo = new MockRepository(false);
    const before = await repo.getInspection(opsCtx, 'ins-421');
    const beforeScore = before.priority!.score;
    const beforeRecurrence = before.priority!.factors.recurrence;
    expect(beforeRecurrence).toBe(0);

    const confirmed = await repo.reviewRecurrenceFlag(
      opsCtx,
      'rec-01',
      'confirmed',
      'Same wheel-path defect.'
    );
    expect(confirmed.status).toBe('confirmed');

    const after = await repo.getInspection(opsCtx, 'ins-421');
    const f = after.priority!.factors;
    expect(f.recurrence).toBe(15);
    expect(after.priority!.score).toBe(
      Math.min(100, f.severity + f.roadImportance + f.sensitivePlaces + f.recurrence + f.waitingTime)
    );
    expect(after.priority!.score).toBeGreaterThanOrEqual(Math.min(100, beforeScore + 15));
  });

  it('manages team members, crews, and guards the last Owner', async () => {
    const repo = new MockRepository(false);

    const inv = await repo.inviteMember(ownerCtx, {
      email: 'new.inspector@abcinfra.in',
      role: 'field_inspector',
    });
    expect(inv.inviteUrl).toContain('/accept-invite?token=');

    // Demoting admin succeeds, demoting the last active owner fails with 409
    await repo.updateMemberRole(ownerCtx, 'usr-abc-adm2', 'operations_manager');
    await expect(
      repo.updateMemberRole(ownerCtx, 'usr-abc-adm1', 'admin')
    ).rejects.toMatchObject({ status: 409 });

    const crew = await repo.upsertCrew(opsCtx, {
      name: 'Crew Gamma',
      memberIds: ['usr-abc-fo3'],
    });
    expect(crew.name).toBe('Crew Gamma');
  });

  it('restricts road and org mutations to management roles and owner/admin', async () => {
    const repo = new MockRepository(false);
    await expect(
      repo.upsertRoad(inspectorCtx, {
        code: 'SEG-99',
        name: 'Unauthorised',
        responsibilityType: 'client_owned',
        roadImportance: 'Low',
      })
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      repo.updateOrganisation(inspectorCtx, { name: 'Hacked' })
    ).rejects.toMatchObject({ status: 403 });

    const road = await repo.upsertRoad(opsCtx, {
      code: 'SEG-30',
      name: 'East Bypass',
      responsibilityType: 'client_owned',
      roadImportance: 'Medium',
    });
    expect(road.code).toBe('SEG-30');
  });
});
