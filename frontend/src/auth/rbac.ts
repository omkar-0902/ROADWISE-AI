import type { Role } from '../types/domain';

export type Permission =
  | 'org.view_dashboard'
  | 'org.edit_profile'
  | 'activity.view_org'
  | 'team.view'
  | 'team.manage_members'
  | 'team.manage_admins'
  | 'team.manage_crews'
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

export const ALL_ROLES: readonly Role[] = [
  'owner',
  'admin',
  'operations_manager',
  'field_inspector',
];

export function isManagementRole(role: Role): boolean {
  return role === 'owner' || role === 'admin' || role === 'operations_manager';
}

export function getRoleHomePath(role: Role): string {
  switch (role) {
    case 'field_inspector':
      return '/app/inspections';
    case 'owner':
    case 'admin':
    case 'operations_manager':
    default:
      return '/app/overview';
  }
}

export const ROLE_META: Record<
  Role,
  { label: string; shortLabel: string; description: string }
> = {
  owner: {
    label: 'Owner',
    shortLabel: 'Owner',
    description:
      'Everything Admin can do, plus organisation settings and inviting/managing admin accounts.',
  },
  admin: {
    label: 'Admin',
    shortLabel: 'Admin',
    description:
      'Organisation-wide read and operations, team and invitations, and roads & contracts.',
  },
  operations_manager: {
    label: 'Operations Manager',
    shortLabel: 'Ops Mgr',
    description:
      'Reviews inspections, manages crews and roads, assigns repairs to crews, and records verification decisions.',
  },
  field_inspector: {
    label: 'Field Inspector',
    shortLabel: 'Inspector',
    description:
      'Creates inspections, views own/assigned inspections & linked repairs, updates repair progress, and uploads after-repair evidence.',
  },
};

const OPERATIONS_PERMS: Permission[] = [
  'org.view_dashboard',
  'activity.view_org',
  'team.view',
  'team.manage_crews',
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
  'verification.decide',
  'recurrence.view',
  'recurrence.review',
  'analytics.view',
  'reports.export',
  'settings.account',
];

const ADMIN_PERMS: Permission[] = [
  ...OPERATIONS_PERMS,
  'team.manage_members',
];

export const PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  owner: new Set<Permission>([
    ...ADMIN_PERMS,
    'team.manage_admins',
    'org.edit_profile',
    'settings.org',
  ]),
  admin: new Set<Permission>(ADMIN_PERMS),
  operations_manager: new Set<Permission>(OPERATIONS_PERMS),
  field_inspector: new Set<Permission>([
    'roads.view',
    'inspection.create',
    'inspection.view_scoped',
    'detection.run',
    'detection.review',
    'severity.set',
    'priority.view',
    'repair.view_assigned',
    'repair.update_progress',
    'recurrence.view',
    'settings.account',
  ]),
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return PERMISSIONS[role]?.has(permission) ?? false;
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
    labelByRole: {
      owner: 'Overview',
      admin: 'Overview',
      operations_manager: 'Overview',
      field_inspector: 'My Work',
    },
    requiredPermission: 'settings.account',
    mobilePrimaryFor: [...ALL_ROLES],
  },
  {
    id: 'inspections',
    group: 'WORKSPACE',
    path: '/app/inspections',
    labelByRole: {
      owner: 'Inspections',
      admin: 'Inspections',
      operations_manager: 'Inspections',
      field_inspector: 'My Inspections',
    },
    requiredPermission: 'inspection.view_scoped',
    mobilePrimaryFor: ['owner', 'admin', 'operations_manager', 'field_inspector'],
  },
  {
    id: 'detection',
    group: 'WORKSPACE',
    path: '/app/detection',
    labelByRole: {
      owner: 'AI Detection',
      admin: 'AI Detection',
      operations_manager: 'AI Detection',
      field_inspector: 'AI Detection',
    },
    requiredPermission: 'detection.run',
  },
  {
    id: 'map',
    group: 'WORKSPACE',
    path: '/app/map',
    labelByRole: {
      owner: 'Road Map',
      admin: 'Road Map',
      operations_manager: 'Road Map',
      field_inspector: 'Road Map',
    },
    requiredPermission: 'roads.view',
  },
  {
    id: 'repairs',
    group: 'MAINTENANCE',
    path: '/app/repairs',
    labelByRole: {
      owner: 'Repair Management',
      admin: 'Repair Management',
      operations_manager: 'Repair Management',
      field_inspector: 'My Repairs',
    },
    requiredPermission: 'repair.view_all',
    mobilePrimaryFor: ['owner', 'admin', 'operations_manager', 'field_inspector'],
  },
  {
    id: 'verification',
    group: 'MAINTENANCE',
    path: '/app/verification',
    labelByRole: {
      owner: 'Verification',
      admin: 'Verification',
      operations_manager: 'Verification',
    },
    requiredPermission: 'verification.view_queue',
  },
  {
    id: 'recurrence',
    group: 'MAINTENANCE',
    path: '/app/recurrence',
    labelByRole: {
      owner: 'Recurrence',
      admin: 'Recurrence',
      operations_manager: 'Recurrence',
      field_inspector: 'Recurrence',
    },
    requiredPermission: 'recurrence.view',
  },
  {
    id: 'analytics',
    group: 'INSIGHTS',
    path: '/app/analytics',
    labelByRole: {
      owner: 'Analytics & Reports',
      admin: 'Analytics & Reports',
      operations_manager: 'Analytics & Reports',
    },
    requiredPermission: 'analytics.view',
    mobilePrimaryFor: ['owner', 'admin', 'operations_manager'],
  },
  {
    id: 'team',
    group: 'ADMINISTRATION',
    path: '/app/team',
    labelByRole: {
      owner: 'Team & Crews',
      admin: 'Team & Crews',
      operations_manager: 'Team & Crews',
    },
    requiredPermission: 'team.view',
  },
  {
    id: 'roads',
    group: 'ADMINISTRATION',
    path: '/app/roads',
    labelByRole: {
      owner: 'Roads & Contracts',
      admin: 'Roads & Contracts',
      operations_manager: 'Roads & Contracts',
      field_inspector: 'Roads & Contracts',
    },
    requiredPermission: 'roads.view',
  },
  {
    id: 'settings',
    group: 'ADMINISTRATION',
    path: '/app/settings',
    labelByRole: {
      owner: 'Settings',
      admin: 'Settings',
      operations_manager: 'Settings',
      field_inspector: 'Settings',
    },
    requiredPermission: 'settings.account',
  },
];

export function getNavForRole(role: Role): Array<NavItemConfig & { label: string }> {
  return NAV_ITEMS.filter((item) => {
    if (!item.labelByRole[role]) return false;
    if (item.id === 'repairs') {
      return hasPermission(role, 'repair.view_all') || hasPermission(role, 'repair.view_assigned');
    }
    return hasPermission(role, item.requiredPermission);
  }).map((item) => ({
    ...item,
    label: item.labelByRole[role]!,
  }));
}

export function canAccessRoute(role: Role, pathname: string): boolean {
  if (pathname.startsWith('/app/analytics')) return hasPermission(role, 'analytics.view');
  if (pathname.startsWith('/app/team')) return hasPermission(role, 'team.view');
  if (pathname.startsWith('/app/inspections/new')) return hasPermission(role, 'inspection.create');
  if (pathname.startsWith('/app/detection')) return hasPermission(role, 'detection.run');
  if (pathname.startsWith('/app/repairs')) {
    return hasPermission(role, 'repair.view_all') || hasPermission(role, 'repair.view_assigned');
  }
  if (pathname.startsWith('/app/verification')) return hasPermission(role, 'verification.view_queue');
  return true;
}
