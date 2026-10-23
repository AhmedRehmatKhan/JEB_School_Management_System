import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { PAGINATION_DEFAULT_LIMIT } from '@jeb/shared/constants';
import type { AccountStatus, UserRole } from '@jeb/shared/constants';

export interface UserListRow {
  id: string;
  username: string;
  full_name: string;
  phone: string | null;
  recovery_email: string | null;
  status: AccountStatus;
  must_change_password: boolean;
  created_at: string;
  roles: UserRole[];
}

export interface UserListResult {
  rows: UserListRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function listUsers(options: {
  page?: number;
  limit?: number;
  search?: string;
  status?: AccountStatus;
  role?: UserRole;
  campusId?: string | null;
}): Promise<UserListResult> {
  const admin = createAdminClient();
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? PAGINATION_DEFAULT_LIMIT));
  const from = (page - 1) * limit;

  let query = admin
    .from('profiles')
    .select(
      'id, username, full_name, phone, recovery_email, status, must_change_password, created_at',
      {
        count: 'exact',
      }
    )
    .order('created_at', { ascending: false })
    .range(from, from + limit - 1);

  if (options.search) {
    const term = `%${options.search.replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
    query = query.or(`username.ilike.${term},full_name.ilike.${term}`);
  }
  if (options.status) {
    query = query.eq('status', options.status);
  }
  if (options.campusId) {
    query = query.eq('campus_id', options.campusId);
  }

  const { data: profiles, count, error } = await query;
  if (error) throw new Error(`Failed to list users: ${error.message}`);

  const ids = (profiles ?? []).map((p) => p.id);
  let rolesByUser = new Map<string, UserRole[]>();

  if (ids.length > 0) {
    const { data: roleRows, error: roleError } = await admin
      .from('user_roles')
      .select('user_id, role')
      .in('user_id', ids);
    if (roleError) throw new Error(`Failed to load roles: ${roleError.message}`);

    rolesByUser = new Map();
    for (const row of (roleRows ?? []) as Array<{ user_id: string; role: UserRole }>) {
      rolesByUser.set(row.user_id, [...(rolesByUser.get(row.user_id) ?? []), row.role]);
    }
  }

  let rows: UserListRow[] = (profiles ?? []).map((p) => ({
    ...p,
    status: p.status as AccountStatus,
    roles: rolesByUser.get(p.id) ?? [],
  }));

  if (options.role) {
    rows = rows.filter((row) => row.roles.includes(options.role as UserRole));
  }

  const total = options.role ? rows.length : (count ?? 0);

  return {
    rows,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getUsernameExists(username: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin.from('profiles').select('id').eq('username', username).maybeSingle();
  return Boolean(data);
}

export interface CampusOption {
  id: string;
  code: string;
  name: string;
}

export async function listCampuses(schoolId: string): Promise<CampusOption[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('campuses')
    .select('id, code, name')
    .eq('school_id', schoolId)
    .eq('is_active', true)
    .order('code');

  if (error) throw new Error(`Failed to load campuses: ${error.message}`);
  return data ?? [];
}
