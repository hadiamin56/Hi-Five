export const ROLES = ['owner', 'editor'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  'content:write', 'content:publish', 'content:restore',
  'products:write', 'media:write', 'media:delete',
  'enquiries:read', 'enquiries:write', 'enquiries:export',
  'users:manage', 'settings:write', 'backup:manage', 'audit:read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const EDITOR: readonly Permission[] = [
  'content:write', 'products:write', 'media:write', 'enquiries:read', 'enquiries:write',
];

/** Single source of truth. The API enforces this; the admin UI only mirrors it. */
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  editor: EDITOR,
};

export const can = (role: Role | undefined, perm: Permission): boolean =>
  role !== undefined && ROLE_PERMISSIONS[role].includes(perm);
