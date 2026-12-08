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
  'maintenance_crew',
  'verification_officer',
];

export function isManagementRole(role: Role): boolean {
  return role === 'owner' || role === 'admin' || role === 'operations_manager';
}

export const ROLE_META: Record<
  Role,
  {
    label: string;
    shortLabel: string;
    description: string;
    purpose: string;
    badgeClass: string;
  }
> = {
  owner: {
    label: 'Organisation Owner',
    shortLabel: 'Owner',
    description:
      'Full organisation control including admins, team, roads, repair dispatch, recurrence confirmation, and analytics.',
    purpose: 'Executive oversight, KPI performance, and owner-only workspace settings.',
    badgeClass: 'border-[#3730A3]/30 bg-[#EEF2FF] text-[#3730A3]',
  },
  admin: {
    label: 'Administrator',
    shortLabel: 'Admin',
    description:
      'Manages team members, crews, roads, contracts, and operational readiness across the organisation.',
    purpose: 'Team roles, invitations, maintenance crews, and roads & contracts administration.',
    badgeClass: 'border-[#0F766E]/30 bg-[#F0FDFA] text-[#0F766E]',
  },
  operations_manager: {
    label: 'Operations Manager',
    shortLabel: 'Ops Mgr',
    description:
      'Reviews AI detections, sets priority inputs, assigns eligible repairs to crews, reviews recurrence, and views analytics.',
    purpose: 'Daily triage, AI detection confirmation, repair dispatch, and recurrence review.',
    badgeClass: 'border-[#0058DD]/30 bg-[#EFF6FF] text-[#0058DD]',
  },
  field_inspector: {
    label: 'Field Inspector',
    shortLabel: 'Inspector',
    description:
      'Captures road damage inspections, uploads photos, runs AI pothole detection, and proposes detections & severity.',
    purpose: 'Field inspections, photo capture, and preliminary detection review.',
    badgeClass: 'border-[#B54708]/30 bg-[#FFFAEB] text-[#B54708]',
  },
  maintenance_crew: {
    label: 'Maintenance Crew',
    shortLabel: 'Crew',
    description:
      'Executes assigned repair jobs, updates progress, and uploads after-repair photo evidence for verification.',
    purpose: 'Assigned repair execution and after-repair photo evidence uploads.',
    badgeClass: 'border-[#1E6B52]/30 bg-[#ECFDF5] text-[#1E6B52]',
  },
  verification_officer: {
    label: 'Verification Officer',
    shortLabel: 'Verifier',
    description:
      'Reviews before/after repair evidence and records immutable verification decisions.',
    purpose: 'Before/after repair inspection and final verification decisions.',
    badgeClass: 'border-[#6D28D9]/30 bg-[#F5F3FF] text-[#6D28D9]',
  },
};

const OPERATIONS_PERMS: Permission[] = [
  'org.view_dashboard',
  'activity.view_org',
  'team.view',
  'team.manage_crews',
  'roads.view',
  'roads.manage',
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
];

const ADMIN_PERMS: Permission[] = [
  ...OPERATIONS_PERMS,
  'org.edit_profile',
  'team.manage_members',
  'settings.org',
];

export const PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  owner: new Set<Permission>([...ADMIN_PERMS, 'team.manage_admins']),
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
    'recurrence.view',
    'settings.account',
  ]),
  maintenance_crew: new Set<Permission>([
    'roads.view',
    'inspection.create',
    'inspection.view_scoped',
    'priority.view',
    'repair.view_assigned',
    'repair.update_progress',
    'recurrence.view',
    'settings.account',
  ]),
  verification_officer: new Set<Permission>([
    'roads.view',
    'inspection.view_scoped',
    'priority.view',
    'repair.view_all',
    'verification.view_queue',
    'verification.decide',
    'recurrence.view',
    'settings.account',
  ]),
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return PERMISSIONS[role]?.has(permission) ?? false;
}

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

export interface RoleNavEntry {
  id: NavItemId;
  section: string;
  label: string;
  mobilePrimary?: boolean;
}

const NAV_PATHS: Record<NavItemId, string> = {
  overview: '/app/overview',
  inspections: '/app/inspections',
  new_inspection: '/app/inspections/new',
  detection: '/app/detection',
  map: '/app/map',
  repairs: '/app/repairs',
  verification: '/app/verification',
  recurrence: '/app/recurrence',
  analytics: '/app/analytics',
  team: '/app/team',
  roads: '/app/roads',
  settings: '/app/settings',
};

/**
 * Single source of truth for per-role sidebar ordering, section labels, and route guards.
 */
export const ROLE_NAV_MAP: Record<Role, readonly RoleNavEntry[]> = {
  owner: [
    { id: 'overview', section: 'EXECUTIVE OVERSIGHT', label: 'Overview', mobilePrimary: true },
    { id: 'analytics', section: 'EXECUTIVE OVERSIGHT', label: 'Analytics', mobilePrimary: true },
    { id: 'team', section: 'EXECUTIVE OVERSIGHT', label: 'Team' },
    { id: 'roads', section: 'EXECUTIVE OVERSIGHT', label: 'Roads' },
    { id: 'settings', section: 'EXECUTIVE OVERSIGHT', label: 'Settings' },
    { id: 'inspections', section: 'OPERATIONS MONITOR', label: 'Inspections', mobilePrimary: true },
    { id: 'detection', section: 'OPERATIONS MONITOR', label: 'AI Detection' },
    { id: 'map', section: 'OPERATIONS MONITOR', label: 'Road Map' },
    { id: 'repairs', section: 'OPERATIONS MONITOR', label: 'Repairs', mobilePrimary: true },
    { id: 'verification', section: 'OPERATIONS MONITOR', label: 'Verification' },
    { id: 'recurrence', section: 'OPERATIONS MONITOR', label: 'Recurrence' },
  ],
  admin: [
    { id: 'team', section: 'ADMINISTRATION', label: 'Team', mobilePrimary: true },
    { id: 'roads', section: 'ADMINISTRATION', label: 'Roads and Contracts', mobilePrimary: true },
    { id: 'overview', section: 'ADMINISTRATION', label: 'Overview', mobilePrimary: true },
    { id: 'inspections', section: 'OPERATIONS & INSIGHTS', label: 'Inspections' },
    { id: 'detection', section: 'OPERATIONS & INSIGHTS', label: 'AI Detection' },
    { id: 'map', section: 'OPERATIONS & INSIGHTS', label: 'Road Map' },
    { id: 'repairs', section: 'OPERATIONS & INSIGHTS', label: 'Repairs' },
    { id: 'verification', section: 'OPERATIONS & INSIGHTS', label: 'Verification' },
    { id: 'recurrence', section: 'OPERATIONS & INSIGHTS', label: 'Recurrence' },
    { id: 'analytics', section: 'OPERATIONS & INSIGHTS', label: 'Analytics & Reports', mobilePrimary: true },
  ],
  operations_manager: [
    { id: 'inspections', section: 'DAILY OPERATIONS', label: 'Inspections', mobilePrimary: true },
    { id: 'repairs', section: 'DAILY OPERATIONS', label: 'Repairs', mobilePrimary: true },
    { id: 'verification', section: 'DAILY OPERATIONS', label: 'Verification', mobilePrimary: true },
    { id: 'recurrence', section: 'DAILY OPERATIONS', label: 'Recurrence' },
    { id: 'overview', section: 'DISPATCH & ASSETS', label: 'Overview', mobilePrimary: true },
    { id: 'detection', section: 'DISPATCH & ASSETS', label: 'AI Detection' },
    { id: 'map', section: 'DISPATCH & ASSETS', label: 'Road Map' },
    { id: 'analytics', section: 'DISPATCH & ASSETS', label: 'Analytics & Reports' },
    { id: 'team', section: 'DISPATCH & ASSETS', label: 'Team & Crews' },
    { id: 'roads', section: 'DISPATCH & ASSETS', label: 'Roads & Contracts' },
  ],
  field_inspector: [
    { id: 'overview', section: 'WORKSPACE', label: 'My Work', mobilePrimary: true },
    { id: 'inspections', section: 'WORKSPACE', label: 'My Inspections', mobilePrimary: true },
    { id: 'new_inspection', section: 'WORKSPACE', label: 'New Inspection' },
    { id: 'detection', section: 'WORKSPACE', label: 'AI Detection', mobilePrimary: true },
    { id: 'map', section: 'WORKSPACE', label: 'Road Map', mobilePrimary: true },
    { id: 'recurrence', section: 'INSIGHTS', label: 'Recurrence' },
    { id: 'roads', section: 'REFERENCE', label: 'Roads & Contracts' },
    { id: 'settings', section: 'ACCOUNT', label: 'Settings' },
  ],
  maintenance_crew: [
    { id: 'overview', section: 'MAINTENANCE', label: 'My Work', mobilePrimary: true },
    { id: 'repairs', section: 'MAINTENANCE', label: 'My Jobs', mobilePrimary: true },
    { id: 'inspections', section: 'FIELD RECORDS', label: 'Inspections', mobilePrimary: true },
    { id: 'new_inspection', section: 'FIELD RECORDS', label: 'New Inspection' },
    { id: 'map', section: 'FIELD RECORDS', label: 'Road Map', mobilePrimary: true },
    { id: 'recurrence', section: 'FIELD RECORDS', label: 'Recurrence' },
    { id: 'roads', section: 'REFERENCE', label: 'Roads & Contracts' },
    { id: 'settings', section: 'ACCOUNT', label: 'Settings' },
  ],
  verification_officer: [
    { id: 'overview', section: 'VERIFICATION', label: 'My Work', mobilePrimary: true },
    { id: 'verification', section: 'VERIFICATION', label: 'Verification', mobilePrimary: true },
    { id: 'repairs', section: 'VERIFICATION', label: 'Repairs', mobilePrimary: true },
    { id: 'inspections', section: 'OVERSIGHT', label: 'Inspections', mobilePrimary: true },
    { id: 'map', section: 'OVERSIGHT', label: 'Road Map' },
    { id: 'recurrence', section: 'OVERSIGHT', label: 'Recurrence' },
    { id: 'roads', section: 'REFERENCE', label: 'Roads & Contracts' },
    { id: 'settings', section: 'ACCOUNT', label: 'Settings' },
  ],
};

export type NavGroup = string;

export interface NavItemConfig {
  id: NavItemId;
  group: string;
  path: string;
  label: string;
  mobilePrimary: boolean;
}

export function getNavForRole(role: Role): NavItemConfig[] {
  const entries = ROLE_NAV_MAP[role] ?? [];
  return entries
    .filter((entry) => entry.id !== 'new_inspection' || hasPermission(role, 'inspection.create'))
    .map((entry) => ({
      id: entry.id,
      group: entry.section,
      path: NAV_PATHS[entry.id],
      label: entry.label,
      mobilePrimary: Boolean(entry.mobilePrimary),
    }));
}

export function getRoleHomePath(role: Role): string {
  if (isManagementRole(role)) return '/app/overview';
  return getNavForRole(role)[0]?.path ?? '/app/overview';
}

export function canAccessRoute(role: Role, pathname: string): boolean {
  const allowed = new Set<NavItemId>(getNavForRole(role).map((item) => item.id));
  if (pathname === '/app' || pathname === '/app/') return true;
  if (pathname.startsWith('/app/overview')) return allowed.has('overview');
  if (pathname.startsWith('/app/inspections/new')) {
    return allowed.has('new_inspection') && hasPermission(role, 'inspection.create');
  }
  if (pathname.startsWith('/app/inspections')) return allowed.has('inspections');
  if (pathname.startsWith('/app/detection')) return allowed.has('detection');
  if (pathname.startsWith('/app/map')) return allowed.has('map');
  if (pathname.startsWith('/app/repairs')) return allowed.has('repairs');
  if (pathname.startsWith('/app/verification')) return allowed.has('verification');
  if (pathname.startsWith('/app/recurrence')) return allowed.has('recurrence');
  if (pathname.startsWith('/app/analytics')) return allowed.has('analytics');
  if (pathname.startsWith('/app/team')) return allowed.has('team');
  if (pathname.startsWith('/app/roads')) return allowed.has('roads');
  if (pathname.startsWith('/app/settings')) return allowed.has('settings');
  return false;
}
