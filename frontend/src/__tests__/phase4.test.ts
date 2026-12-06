import { describe, expect, it } from 'vitest';
import { MockRepository } from '../services/repository/MockRepository';

describe('Phase 4 — Recurrence, Team, Roads & Settings', () => {
  const adminCtx = {
    userId: 'usr-abc-adm1',
    organisationId: 'org-abc',
    role: 'administrator' as const,
  };
  const fieldCtx = {
    userId: 'usr-abc-fo1',
    organisationId: 'org-abc',
    role: 'field_ops' as const,
  };

  it('confirms recurrence flag and adds +15 points to priority', async () => {
    const repo = new MockRepository(false);
    const before = await repo.getInspection(adminCtx, 'ins-421');
    const beforeScore = before.priority!.score;

    const confirmed = await repo.reviewRecurrenceFlag(
      adminCtx,
      'rec-01',
      'confirmed',
      'Same wheel-path defect.'
    );
    expect(confirmed.status).toBe('confirmed');

    const after = await repo.getInspection(adminCtx, 'ins-421');
    expect(after.priority!.factors.recurrence).toBe(15);
    expect(after.priority!.score).toBe(Math.min(100, beforeScore + 15));
  });

  it('manages team members, crews, and guards the last Administrator', async () => {
    const repo = new MockRepository(false);

    const inv = await repo.inviteMember(adminCtx, {
      email: 'new.ops@abcinfra.in',
      role: 'field_ops',
    });
    expect(inv.inviteUrl).toContain('/sign-in?invite=');

    // Demote one of two admins succeeds, demoting the last active admin fails
    await repo.updateMemberRole(adminCtx, 'usr-abc-adm2', 'field_ops');
    await expect(
      repo.updateMemberRole(adminCtx, 'usr-abc-adm1', 'field_ops')
    ).rejects.toMatchObject({ status: 409 });

    const crew = await repo.upsertCrew(adminCtx, {
      name: 'Crew Gamma',
      memberIds: ['usr-abc-fo1'],
    });
    expect(crew.name).toBe('Crew Gamma');
  });

  it('restricts road and org mutations to Administrator only', async () => {
    const repo = new MockRepository(false);
    await expect(
      repo.upsertRoad(fieldCtx, {
        code: 'SEG-99',
        name: 'Unauthorised',
        responsibilityType: 'client_owned',
        roadImportance: 'Low',
      })
    ).rejects.toMatchObject({ status: 403 });

    await expect(
      repo.updateOrganisation(fieldCtx, { name: 'Hacked' })
    ).rejects.toMatchObject({ status: 403 });

    const road = await repo.upsertRoad(adminCtx, {
      code: 'SEG-30',
      name: 'East Bypass',
      responsibilityType: 'client_owned',
      roadImportance: 'Medium',
    });
    expect(road.code).toBe('SEG-30');
  });
});
