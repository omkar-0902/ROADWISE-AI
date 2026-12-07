import { describe, expect, it } from 'vitest';
import { MockRepository } from '../services/repository/MockRepository';

describe('Phase 3 — Repair Assignment, Responsibility Gate & Verification', () => {
  const opsCtx = {
    userId: 'usr-abc-ops1',
    organisationId: 'org-abc',
    role: 'operations_manager' as const,
  };
  const crewCtx = {
    userId: 'usr-abc-fo3',
    organisationId: 'org-abc',
    role: 'maintenance_crew' as const,
  };
  const verifierCtx = {
    userId: 'usr-abc-fo2',
    organisationId: 'org-abc',
    role: 'verification_officer' as const,
  };

  it('blocks repair assignment on external roads', async () => {
    const repo = new MockRepository(false);
    // ins-403 is on road-04 (NH-44-EXT, external)
    await expect(
      repo.assignRepair(opsCtx, 'ins-403', {
        crewId: 'crew-alpha',
        dueDate: '2026-12-20',
        notes: 'Should fail',
      })
    ).rejects.toMatchObject({ status: 400 });
  });

  it('completes assign -> in progress -> photo upload -> awaiting verification -> unable to confirm -> verified', async () => {
    const repo = new MockRepository(false);

    // 1. Assign eligible Under Review inspection (ins-404 on road-01)
    const assigned = await repo.assignRepair(opsCtx, 'ins-404', {
      crewId: 'crew-alpha',
      dueDate: '2026-12-20',
      notes: 'Patch right lane cluster.',
    });
    expect(assigned.inspection.status).toBe('Assigned');
    expect(assigned.repairTask?.crewId).toBe('crew-alpha');

    // 2. Crew starts repair work
    const inProgress = await repo.updateRepairProgress(crewCtx, assigned.repairTask!.id, {
      status: 'In Progress',
      notes: 'Milling started.',
    });
    expect(inProgress.inspection.status).toBe('In Progress');

    // 3. Submitting for verification without after photo is rejected
    await expect(
      repo.updateRepairProgress(crewCtx, assigned.repairTask!.id, {
        status: 'Awaiting Verification',
        notes: 'Done',
        afterImageUrls: [],
      })
    ).rejects.toMatchObject({ status: 400 });

    // 4. Submitting with after photo succeeds
    const awaiting = await repo.updateRepairProgress(crewCtx, assigned.repairTask!.id, {
      status: 'Awaiting Verification',
      notes: 'Hot-mix compacted.',
      afterImageUrls: ['/images/road/rw-06-repair-after-1280.jpg'],
    });
    expect(awaiting.inspection.status).toBe('Awaiting Verification');

    // 5. Unable to Confirm keeps status in Awaiting Verification and logs immutable decision
    const unable = await repo.recordVerificationDecision(verifierCtx, 'ins-404', {
      outcome: 'Unable to Confirm',
      reason: 'Shadow obscures left edge.',
    });
    expect(unable.inspection.status).toBe('Awaiting Verification');
    expect(unable.inspection.unableToConfirmFlag?.reason).toContain('Shadow');
    expect(unable.verificationDecisions).toHaveLength(1);

    // 6. Verified transitions status and appends second immutable decision
    const verified = await repo.recordVerificationDecision(verifierCtx, 'ins-404', {
      outcome: 'Verified',
      reason: 'Daylight photo confirms flush surface.',
    });
    expect(verified.inspection.status).toBe('Verified');
    expect(verified.verificationDecisions).toHaveLength(2);
  });
});
