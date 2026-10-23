import 'server-only';

import { createClient as createUserClient, type SupabaseClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { requireSupabaseEnv } from '@/lib/env';
import type { UserRole } from '@jeb/shared/constants';
import { ApiError } from './errors';

export interface Caller {
  client: SupabaseClient;
  userId: string;
  email: string | null;
}

export async function getCallerClient(request: Request): Promise<Caller | null> {
  const authHeader = request.headers.get('authorization');
  let client: SupabaseClient;

  if (authHeader?.toLowerCase().startsWith('bearer ')) {
    const { url, key } = requireSupabaseEnv();
    client = createUserClient(url, key, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } else {
    client = await createClient();
  }

  const { data } = await client.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  return {
    client,
    userId: claims.sub,
    email: (claims.email as string | undefined) ?? null,
  };
}

export async function requireCaller(request: Request): Promise<Caller> {
  const caller = await getCallerClient(request);
  if (!caller) {
    throw new ApiError(401, 'unauthorized', 'You must be signed in.');
  }
  return caller;
}

export interface CallerContext extends Caller {
  roles: UserRole[];
  permissions: Set<string>;
}

export async function getCallerContext(request: Request): Promise<CallerContext | null> {
  const caller = await getCallerClient(request);
  if (!caller) return null;

  const { client, userId } = caller;

  const { data: roleRows, error: rolesError } = await client
    .from('user_roles')
    .select('role')
    .eq('user_id', userId);
  if (rolesError) throw new ApiError(500, 'internal_error', 'Could not load your roles.');

  const roles = ((roleRows ?? []) as Array<{ role: UserRole }>).map((row) => row.role);
  const permissions = new Set<string>();

  if (roles.length > 0) {
    const { data: rolePerms } = await client
      .from('role_permissions')
      .select('permission_code')
      .in('role', roles);
    for (const row of (rolePerms ?? []) as Array<{ permission_code: string }>) {
      permissions.add(row.permission_code);
    }
  }

  const { data: overrides } = await client
    .from('user_permission_overrides')
    .select('permission_code, effect')
    .eq('user_id', userId);
  for (const row of (overrides ?? []) as Array<{ permission_code: string; effect: string }>) {
    if (row.effect === 'grant') permissions.add(row.permission_code);
    else permissions.delete(row.permission_code);
  }

  return { ...caller, roles, permissions };
}

export async function requirePermission(
  request: Request,
  permission: string
): Promise<CallerContext> {
  const context = await getCallerContext(request);
  if (!context) {
    throw new ApiError(401, 'unauthorized', 'You must be signed in.');
  }
  if (!context.permissions.has(permission)) {
    throw new ApiError(403, 'forbidden', 'You do not have permission to perform this action.');
  }
  return context;
}
