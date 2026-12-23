import type { NavTab } from '../types/clinic.ts';

export type AppRole =
  | 'clinic_admin'
  | 'dentist'
  | 'assistant'
  | 'receptionist'
  | 'inventory_manager'
  | 'accountant';

// Single source of truth for navigation tab authorization.
// Backend routes enforce the same permission codes independently.
export const TAB_ACCESS_RULES: Record<NavTab, { anyOfPermissions: string[]; deniedRoles?: AppRole[] }> = {
  dashboard: {
    anyOfPermissions: ['appointments:manage', 'patients:read', 'inventory:read', 'finance:read', 'reports:view'],
  },
  appointments: {
    anyOfPermissions: ['appointments:manage'],
  },
  patients: {
    anyOfPermissions: ['patients:read'],
  },
  clinical: {
    anyOfPermissions: ['clinical:read'],
  },
  inventory: {
    anyOfPermissions: ['inventory:read'],
  },
  finance: {
    anyOfPermissions: ['finance:read'],
  },
  archive: {
    anyOfPermissions: ['reports:view', 'clinical:read'],
    deniedRoles: ['receptionist', 'inventory_manager', 'assistant'],
  },
  reports: {
    anyOfPermissions: ['reports:view'],
    deniedRoles: ['receptionist'],
  },
  settings: {
    anyOfPermissions: ['clinic:manage'],
    deniedRoles: ['receptionist', 'assistant', 'dentist', 'inventory_manager', 'accountant'],
  },
};

export function canAccessTab(tab: NavTab, role: string | undefined, permissions: string[]): boolean {
  if (!role) return false;
  const rule = TAB_ACCESS_RULES[tab];
  if (!rule) return false;
  if (rule.deniedRoles?.includes(role as AppRole)) return false;
  if (permissions.length === 0) return false;
  const permSet = new Set(permissions);
  return rule.anyOfPermissions.some((p) => permSet.has(p));
}

export function canViewFinancialSummary(role: string | undefined, permissions: string[]): boolean {
  if (!role || role === 'receptionist' || role === 'assistant' || role === 'inventory_manager') return false;
  const permSet = new Set(permissions);
  return permSet.has('reports:view') && (permSet.has('finance:read') || role === 'clinic_admin' || role === 'accountant');
}

export function canManageStaffAndAudit(role: string | undefined, permissions: string[]): boolean {
  if (!role || role === 'receptionist') return false;
  const permSet = new Set(permissions);
  return permSet.has('clinic:manage') || permSet.has('audit:view');
}

export function canViewPayroll(role: string | undefined): boolean {
  return role === 'clinic_admin' || role === 'accountant';
}

export const VALID_NAV_TABS: NavTab[] = [
  'dashboard',
  'appointments',
  'patients',
  'clinical',
  'inventory',
  'finance',
  'archive',
  'reports',
  'settings',
];
