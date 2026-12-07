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
  | 'inspection.start_review'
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
  'inspection.start_review',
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

export type NavItemId =
  | 'overview'
  | 'inspections'
  | 'new_inspection'
  | 'detection'
  | 'map'
  | 'repairs'
  | 'verification'
  | 'recurrence'
  | 'analytics'
  | 'team'
  | 'roads'
  | 'settings';

export interface NavItemConfig {
  id: NavItemId;
  group: NavGroup;
  path: string;
  labelByRole: Partial<Record<Role, string>>;
  mobilePrimaryFor?: Role[];
}

/**
 * Single source of truth mapping each of the 4 platform roles to its allowed sidebar items & routes.
 * Both sidebar rendering (`getNavForRole`) and route guarding (`canAccessRoute`) derive from this map.
 */
export const ROLE_NAV_MAP: Record<Role, readonly NavItemId[]> = {
  owner: [
    'overview',
    'inspections',
    'detection',
    'map',
    'repairs',
    'verification',
    'recurrence',
    'analytics',
    'team',
    'roads',
    'settings',
  ],
  admin: [
    'overview',
    'inspections',
    'detection',
    'map',
    'repairs',
    'verification',
    'recurrence',
    'analytics',
    'team',
    'roads',
  ],
  operations_manager: [
    'overview',
    'inspections',
    'detection',
    'map',
    'repairs',
    'verification',
    'recurrence',
    'analytics',
  ],
  field_inspector: [
    'inspections',
    'new_inspection',
    'detection',
    'repairs',
    'verification',
    'map',
  ],
};

export function getRoleHomePath(role: Role): string {
  return role === 'field_inspector' ? '/app/inspections' : '/app/overview';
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
    },
    mobilePrimaryFor: ['owner', 'admin', 'operations_manager'],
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
    mobilePrimaryFor: ['owner', 'admin', 'operations_manager', 'field_inspector'],
  },
  {
    id: 'new_inspection',
    group: 'WORKSPACE',
    path: '/app/inspections/new',
    labelByRole: {
      field_inspector: 'New Inspection',
    },
    mobilePrimaryFor: ['field_inspector'],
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
  },
  {
    id: 'repairs',
    group: 'MAINTENANCE',
    path: '/app/repairs',
    labelByRole: {
      owner: 'Repairs',
      admin: 'Repairs',
      operations_manager: 'Repairs',
      field_inspector: 'My Repairs',
    },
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
      field_inspector: 'Verification',
    },
    mobilePrimaryFor: ['operations_manager'],
  },
  {
    id: 'recurrence',
    group: 'MAINTENANCE',
    path: '/app/recurrence',
    labelByRole: {
      owner: 'Recurrence',
      admin: 'Recurrence',
      operations_manager: 'Recurrence',
    },
  },
  {
    id: 'analytics',
    group: 'INSIGHTS',
    path: '/app/analytics',
    labelByRole: {
      owner: 'Analytics',
      admin: 'Analytics',
      operations_manager: 'Analytics',
    },
    mobilePrimaryFor: ['owner', 'admin', 'operations_manager'],
  },
  {
    id: 'team',
    group: 'ADMINISTRATION',
    path: '/app/team',
    labelByRole: {
      owner: 'Team and Crews',
      admin: 'Team and Crews',
    },
  },
  {
    id: 'roads',
    group: 'ADMINISTRATION',
    path: '/app/roads',
    labelByRole: {
      owner: 'Roads and Contracts',
      admin: 'Roads and Contracts',
    },
  },
  {
    id: 'settings',
    group: 'ADMINISTRATION',
    path: '/app/settings',
    labelByRole: {
      owner: 'Settings',
    },
  },
];

const NAV_ITEMS_BY_ID = new Map<NavItemId, NavItemConfig>(NAV_ITEMS.map((item) => [item.id, item]));

export function getNavForRole(role: Role): Array<NavItemConfig & { label: string }> {
  const orderedIds = ROLE_NAV_MAP[role] ?? [];
  return orderedIds
    .map((id) => NAV_ITEMS_BY_ID.get(id))
    .filter((item): item is NavItemConfig => Boolean(item))
    .map((item) => ({
      ...item,
      label: item.labelByRole[role] ?? item.id,
    }));
}

export function canAccessRoute(role: Role, pathname: string): boolean {
  const allowedIds = new Set<NavItemId>(ROLE_NAV_MAP[role] ?? []);
  if (pathname === '/app' || pathname === '/app/') return true;
  // Specific sub-routes checked before parent prefixes
  if (pathname.startsWith('/app/inspections/new')) {
    return allowedIds.has('new_inspection') || allowedIds.has('inspections');
  }
  if (pathname.startsWith('/app/inspections')) return allowedIds.has('inspections');
  if (pathname.startsWith('/app/overview')) return allowedIds.has('overview');
  if (pathname.startsWith('/app/detection')) return allowedIds.has('detection');
  if (pathname.startsWith('/app/map')) return allowedIds.has('map');
  if (pathname.startsWith('/app/repairs')) return allowedIds.has('repairs');
  if (pathname.startsWith('/app/verification')) return allowedIds.has('verification');
  if (pathname.startsWith('/app/recurrence')) return allowedIds.has('recurrence');
  if (pathname.startsWith('/app/analytics')) return allowedIds.has('analytics');
  if (pathname.startsWith('/app/team')) return allowedIds.has('team');
  if (pathname.startsWith('/app/roads')) return allowedIds.has('roads');
  if (pathname.startsWith('/app/settings')) return allowedIds.has('settings');
  return false;
}
