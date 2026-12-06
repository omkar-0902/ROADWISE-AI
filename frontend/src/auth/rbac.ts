import type { Role } from '../types/domain';

export type Permission =
  | 'org.view_dashboard'
  | 'org.edit_profile'
  | 'activity.view_org'
  | 'team.view'
  | 'team.manage_members'
  | 'roads.view'
  | 'roads.manage'
  | 'inspection.create'
  | 'inspection.assign'
  | 'inspection.view_all'
  | 'inspection.view_scoped'
  | 'detection.run'
  | 'detection.review'
  | 'severity.set'
  | 'priority.view'
  | 'priority.adjust_inputs'
  | 'repair.assign'
  | 'repair.reassign'
  | 'repair.view_all'
  | 'repair.view_assigned'
  | 'repair.update_progress'
  | 'repair.reopen'
  | 'verification.view_queue'
  | 'verification.decide'
  | 'recurrence.view'
  | 'recurrence.review'
  | 'analytics.view'
  | 'reports.export'
  | 'settings.account'
  | 'settings.org';

export const ROLE_META: Record<
  Role,
  { label: string; shortLabel: string; description: string }
> = {
  administrator: {
    label: 'Administrator',
    shortLabel: 'Admin',
    description:
      'Combines organisation management, team & road administration, AI review confirmation, prioritisation, repair assignment, and analytics.',
  },
  field_ops: {
    label: 'Field Operations Team',
    shortLabel: 'Field Ops',
    description:
      'Combines field inspection capture, pothole image uploads, AI detection review, assigned repair execution, evidence upload, and verification decisions.',
  },
};

export const PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  administrator: new Set<Permission>([
    'org.view_dashboard',
    'org.edit_profile',
    'activity.view_org',
    'team.view',
    'team.manage_members',
    'roads.view',
    'roads.manage',
    'inspection.create',
    'inspection.assign',
    'inspection.view_all',
    'inspection.view_scoped',
    'detection.run',
    'detection.review',
    'severity.set',
    'priority.view',
    'priority.adjust_inputs',
    'repair.assign',
    'repair.reassign',
    'repair.view_all',
    'repair.reopen',
    'verification.view_queue',
    'recurrence.view',
    'recurrence.review',
    'analytics.view',
    'reports.export',
    'settings.account',
    'settings.org',
  ]),
  field_ops: new Set<Permission>([
    'roads.view',
    'inspection.create',
    'inspection.view_scoped',
    'detection.run',
    'detection.review',
    'severity.set',
    'priority.view',
    'repair.view_assigned',
    'repair.update_progress',
    'verification.view_queue',
    'verification.decide',
    'recurrence.view',
    'settings.account',
  ]),
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return PERMISSIONS[role].has(permission);
}

export type NavGroup = 'WORKSPACE' | 'MAINTENANCE' | 'INSIGHTS' | 'ADMINISTRATION';

export interface NavItemConfig {
  id: string;
  group: NavGroup;
  path: string;
  labelByRole: Partial<Record<Role, string>>;
  requiredPermission: Permission;
  mobilePrimaryFor?: Role[];
}

export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'overview',
    group: 'WORKSPACE',
    path: '/app/overview',
    labelByRole: { administrator: 'Overview', field_ops: 'My Work' },
    requiredPermission: 'settings.account', // accessible to both roles
    mobilePrimaryFor: ['administrator', 'field_ops'],
  },
  {
    id: 'inspections',
    group: 'WORKSPACE',
    path: '/app/inspections',
    labelByRole: { administrator: 'Inspections', field_ops: 'My Inspections' },
    requiredPermission: 'inspection.view_scoped',
    mobilePrimaryFor: ['administrator', 'field_ops'],
  },
  {
    id: 'detection',
    group: 'WORKSPACE',
    path: '/app/detection',
    labelByRole: { administrator: 'AI Detection', field_ops: 'AI Detection' },
    requiredPermission: 'detection.run',
  },
  {
    id: 'map',
    group: 'WORKSPACE',
    path: '/app/map',
    labelByRole: { administrator: 'Road Map', field_ops: 'Road Map' },
    requiredPermission: 'roads.view',
  },
  {
    id: 'repairs',
    group: 'MAINTENANCE',
    path: '/app/repairs',
    labelByRole: { administrator: 'Repair Management', field_ops: 'My Jobs' },
    requiredPermission: 'roads.view', // both have repair.view_all or repair.view_assigned
    mobilePrimaryFor: ['administrator', 'field_ops'],
  },
  {
    id: 'verification',
    group: 'MAINTENANCE',
    path: '/app/verification',
    labelByRole: { administrator: 'Verification', field_ops: 'Verification' },
    requiredPermission: 'verification.view_queue',
    mobilePrimaryFor: ['field_ops'],
  },
  {
    id: 'recurrence',
    group: 'MAINTENANCE',
    path: '/app/recurrence',
    labelByRole: { administrator: 'Recurrence', field_ops: 'Recurrence' },
    requiredPermission: 'recurrence.view',
  },
  {
    id: 'analytics',
    group: 'INSIGHTS',
    path: '/app/analytics',
    labelByRole: { administrator: 'Analytics & Reports' },
    requiredPermission: 'analytics.view',
    mobilePrimaryFor: ['administrator'],
  },
  {
    id: 'team',
    group: 'ADMINISTRATION',
    path: '/app/team',
    labelByRole: { administrator: 'Team' },
    requiredPermission: 'team.view',
  },
  {
    id: 'roads',
    group: 'ADMINISTRATION',
    path: '/app/roads',
    labelByRole: { administrator: 'Roads & Contracts', field_ops: 'Roads & Contracts' },
    requiredPermission: 'roads.view',
  },
  {
    id: 'settings',
    group: 'ADMINISTRATION',
    path: '/app/settings',
    labelByRole: { administrator: 'Settings', field_ops: 'Settings' },
    requiredPermission: 'settings.account',
  },
];

export function getNavForRole(role: Role): Array<NavItemConfig & { label: string }> {
  return NAV_ITEMS.filter(
    (item) => Boolean(item.labelByRole[role]) && hasPermission(role, item.requiredPermission)
  ).map((item) => ({
    ...item,
    label: item.labelByRole[role]!,
  }));
}

export function canAccessRoute(role: Role, pathname: string): boolean {
  if (pathname.startsWith('/app/analytics')) return hasPermission(role, 'analytics.view');
  if (pathname.startsWith('/app/team')) return hasPermission(role, 'team.view');
  if (pathname.startsWith('/app/inspections/new')) return hasPermission(role, 'inspection.create');
  return true;
}
