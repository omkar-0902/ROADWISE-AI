import type { InspectionStatus, ResponsibilityType, Role } from '../types/domain';

export interface TransitionRule {
  from: InspectionStatus;
  to: InspectionStatus;
  allowedRoles: readonly Role[];
  requiresReason?: boolean;
  label: string;
}

const MANAGEMENT_ROLES: readonly Role[] = ['owner', 'admin', 'operations_manager'];

export const STATUS_TRANSITIONS: readonly TransitionRule[] = [
  {
    from: 'New',
    to: 'Under Review',
    allowedRoles: MANAGEMENT_ROLES,
    label: 'Start review',
  },
  {
    from: 'Under Review',
    to: 'Assigned',
    allowedRoles: MANAGEMENT_ROLES,
    label: 'Assign repair',
  },
  {
    from: 'Assigned',
    to: 'In Progress',
    allowedRoles: ['maintenance_crew'],
    label: 'Start repair work',
  },
  {
    from: 'In Progress',
    to: 'Awaiting Verification',
    allowedRoles: ['maintenance_crew'],
    label: 'Submit for verification',
  },
  {
    from: 'Awaiting Verification',
    to: 'Verified',
    allowedRoles: ['verification_officer'],
    requiresReason: true,
    label: 'Mark Verified',
  },
  {
    from: 'Awaiting Verification',
    to: 'Needs Rework',
    allowedRoles: ['verification_officer'],
    requiresReason: true,
    label: 'Mark Needs Rework',
  },
  {
    from: 'Needs Rework',
    to: 'In Progress',
    allowedRoles: ['maintenance_crew'],
    label: 'Resume repair work',
  },
  {
    from: 'Verified',
    to: 'Reopened',
    allowedRoles: MANAGEMENT_ROLES,
    requiresReason: true,
    label: 'Reopen job',
  },
  {
    from: 'Reopened',
    to: 'Assigned',
    allowedRoles: MANAGEMENT_ROLES,
    label: 'Reassign repair',
  },
];

export interface TransitionContext {
  role: Role;
  reason?: string;
  confirmedDetectionsCount?: number;
  roadResponsibility?: ResponsibilityType;
  crewId?: string;
  dueDate?: string;
  afterPhotoCount?: number;
}

export interface TransitionValidationResult {
  allowed: boolean;
  error?: string;
}

export function findTransitionRule(
  from: InspectionStatus,
  to: InspectionStatus
): TransitionRule | undefined {
  return STATUS_TRANSITIONS.find((r) => r.from === from && r.to === to);
}

export function validateTransition(
  from: InspectionStatus,
  to: InspectionStatus,
  ctx: TransitionContext
): TransitionValidationResult {
  const rule = findTransitionRule(from, to);
  if (!rule) {
    return {
      allowed: false,
      error: `Status transition from "${from}" to "${to}" is not permitted.`,
    };
  }

  if (!rule.allowedRoles.includes(ctx.role)) {
    return {
      allowed: false,
      error: `Your role does not have permission to move a record from "${from}" to "${to}".`,
    };
  }

  if (rule.requiresReason && (!ctx.reason || ctx.reason.trim().length < 3)) {
    return {
      allowed: false,
      error: `A reason (at least 3 characters) is required when moving to "${to}".`,
    };
  }

  if (to === 'Assigned') {
    if (ctx.roadResponsibility === 'external') {
      return {
        allowed: false,
        error: 'External authority / action required — external roads cannot be assigned as repair tasks.',
      };
    }
    if (ctx.confirmedDetectionsCount !== undefined && ctx.confirmedDetectionsCount < 1) {
      return {
        allowed: false,
        error: 'At least one confirmed detection is required before assigning a repair.',
      };
    }
    if (!ctx.crewId) {
      return { allowed: false, error: 'A maintenance crew must be selected.' };
    }
    if (!ctx.dueDate) {
      return { allowed: false, error: 'A due date must be specified.' };
    }
  }

  if (to === 'Awaiting Verification') {
    if (ctx.afterPhotoCount !== undefined && ctx.afterPhotoCount < 1) {
      return {
        allowed: false,
        error: 'At least one after-repair photo is required before submitting for verification.',
      };
    }
  }

  return { allowed: true };
}

export function isInspectionOverdue(
  status: InspectionStatus,
  dueDate?: string,
  now: Date = new Date()
): boolean {
  if (!dueDate) return false;
  if (status !== 'Assigned' && status !== 'In Progress' && status !== 'Needs Rework') {
    return false;
  }
  const due = new Date(dueDate);
  const dueEnd = new Date(due.getFullYear(), due.getMonth(), due.getDate(), 23, 59, 59, 999);
  return now.getTime() > dueEnd.getTime();
}
