import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import type { UserRole } from '@jeb/shared/constants';

export interface AuditEntry {
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  ip?: string | null;
  userAgent?: string | null;
}

export async function logAudit(
  actor: { userId: string; roles?: UserRole[] },
  entry: AuditEntry
): Promise<void> {
  const admin = createAdminClient();

  const { data: profile } = await admin
    .from('profiles')
    .select('school_id')
    .eq('id', actor.userId)
    .maybeSingle();

  let roles = actor.roles ?? [];
  if (roles.length === 0) {
    const { data: roleRows } = await admin
      .from('user_roles')
      .select('role')
      .eq('user_id', actor.userId);
    roles = ((roleRows ?? []) as Array<{ role: UserRole }>).map((row) => row.role);
  }

  const { error } = await admin.from('audit_logs').insert({
    school_id: profile?.school_id ?? null,
    actor_id: actor.userId,
    actor_role: roles[0] ?? null,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    before: entry.before ?? null,
    after: entry.after ?? null,
    ip: entry.ip ?? null,
    user_agent: entry.userAgent ?? null,
  });

  if (error) {
    console.error('[audit] Failed to write audit log:', error.message);
  }
}
