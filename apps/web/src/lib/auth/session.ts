import 'server-only';

import { createClient } from '@/lib/supabase/server';
import type { AccountStatus, UserRole } from '@jeb/shared/constants';

export interface SessionProfile {
  id: string;
  username: string;
  full_name: string;
  phone: string | null;
  recovery_email: string | null;
  avatar_path: string | null;
  status: AccountStatus;
  must_change_password: boolean;
  school_id: string;
  campus_id: string | null;
}

export interface SessionCampus {
  id: string;
  code: string;
  name: string;
}

export interface SessionUser {
  id: string;
  email: string | null;
  profile: SessionProfile;
  campus: SessionCampus | null;
  roles: UserRole[];
  permissions: string[];
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select(
      'id, username, full_name, phone, recovery_email, avatar_path, status, must_change_password, school_id, campus_id'
    )
    .eq('id', claims.sub)
    .maybeSingle();

  if (!profile) return null;

  const { data: campus } = profile.campus_id
    ? await supabase
        .from('campuses')
        .select('id, code, name')
        .eq('id', profile.campus_id)
        .maybeSingle()
    : { data: null };

  const { data: roleRows } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', claims.sub);
  const roles = ((roleRows ?? []) as Array<{ role: UserRole }>).map((row) => row.role);

  const permissions = new Set<string>();

  if (roles.length > 0) {
    const { data: rolePerms } = await supabase
      .from('role_permissions')
      .select('permission_code')
      .in('role', roles);
    for (const row of (rolePerms ?? []) as Array<{ permission_code: string }>) {
      permissions.add(row.permission_code);
    }
  }

  const { data: overrides } = await supabase
    .from('user_permission_overrides')
    .select('permission_code, effect')
    .eq('user_id', claims.sub);
  for (const row of (overrides ?? []) as Array<{ permission_code: string; effect: string }>) {
    if (row.effect === 'grant') permissions.add(row.permission_code);
    else permissions.delete(row.permission_code);
  }

  return {
    id: claims.sub,
    email: (claims.email as string | undefined) ?? null,
    profile: profile as SessionProfile,
    campus: (campus as SessionCampus | null) ?? null,
    roles,
    permissions: [...permissions],
  };
}

export function can(user: SessionUser, permission: string): boolean {
  return user.permissions.includes(permission);
}

export function isStaff(user: SessionUser): boolean {
  return user.roles.some((role) => role === 'admin' || role === 'accountant' || role === 'teacher');
}
