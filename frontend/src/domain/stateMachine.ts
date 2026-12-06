import type { InspectionStatus, ResponsibilityType, Role } from '../types/domain';

export interface TransitionRule {
  from: InspectionStatus;
  to: InspectionStatus;
  allowedRoles: readonly Role[];
  requiresReason?: boolean;
  label: string;
}

export const STATUS_TRANSITIONS: readonly TransitionRule[] = [
  {
    from: 'New',
    to: 'Under Review',
    allowedRoles: ['administrator'],
    label: 'Start review',
  },
  {
    from: 'Under Review',
    to: 'Assigned',
    allowedRoles: ['administrator'],
    label: 'Assign repair',
  },
  {
    from: 'Under Review',
    to: 'Closed',
    allowedRoles: ['administrator'],
    requiresReason: true,
    label: 'Close (no damage confirmed)',
  },
  {
    from: 'Assigned',
    to: 'In Progress',
    allowedRoles: ['field_ops'],
    label: 'Start repair work',
  },
  {
    from: 'In Progress',
    to: 'Awaiting Verification',
    allowedRoles: ['field_ops'],
    label: 'Submit for verification',
  },
  {
    from: 'Awaiting Verification',
    to: 'Verified',
    allowedRoles: ['field_ops'],
    requiresReason: true,
    label: 'Mark Verified',
  },
  {
    from: 'Awaiting Verification',
    to: 'Needs Rework',
    allowedRoles: ['field_ops'],
    requiresReason: true,
    label: 'Mark Needs Rework',
  },
  {
    from: 'Needs Rework',
    to: 'In Progress',
    allowedRoles: ['field_ops'],
    label: 'Resume repair work',
  },
  {
    from: 'Verified',
    to: 'Reopened',
    allowedRoles: ['administrator'],
    requiresReason: true,
    label: 'Reopen job',
  },
  {
    from: 'Reopened',
    to: 'Assigned',
    allowedRoles: ['administrator'],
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
  // Compare end-of-day UTC/local conservatively: overdue once today > dueDate day
  const dueEnd = new Date(due.getFullYear(), due.getMonth(), due.getDate(), 23, 59, 59, 999);
  return now.getTime() > dueEnd.getTime();
}
