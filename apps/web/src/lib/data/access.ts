import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';

export async function userHasPermission(userId: string, permission: string): Promise<boolean> {
  const admin = createAdminClient();

  const { data: roleRows } = await admin.from('user_roles').select('role').eq('user_id', userId);
  const roles = (roleRows ?? []).map((row) => row.role);
  if (roles.length === 0) return false;

  const { data: rolePerms } = await admin
    .from('role_permissions')
    .select('permission_code')
    .in('role', roles)
    .eq('permission_code', permission);

  const { data: override } = await admin
    .from('user_permission_overrides')
    .select('effect')
    .eq('user_id', userId)
    .eq('permission_code', permission)
    .maybeSingle();

  if (override) return override.effect === 'grant';
  return (rolePerms ?? []).length > 0;
}
