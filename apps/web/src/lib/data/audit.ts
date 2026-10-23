import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { PAGINATION_DEFAULT_LIMIT } from '@jeb/shared/constants';

export interface AuditLogRow {
  id: number;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor_id: string | null;
  actor_role: string | null;
  created_at: string;
  actor_username: string | null;
  actor_name: string | null;
}

export interface AuditLogResult {
  rows: AuditLogRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function listAuditLogs(options: {
  page?: number;
  limit?: number;
}): Promise<AuditLogResult> {
  const admin = createAdminClient();
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(200, Math.max(1, options.limit ?? PAGINATION_DEFAULT_LIMIT));
  const from = (page - 1) * limit;

  const { data, count, error } = await admin
    .from('audit_logs')
    .select(
      'id, action, entity_type, entity_id, actor_id, actor_role, created_at, actor:profiles!audit_logs_actor_id_fkey(username, full_name)',
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(from, from + limit - 1);

  if (error) throw new Error(`Failed to list audit logs: ${error.message}`);

  const rows: AuditLogRow[] = (data ?? []).map((row) => {
    const actor = (row.actor ?? null) as unknown as { username: string; full_name: string } | null;
    return {
      id: row.id,
      action: row.action,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
      actor_id: row.actor_id,
      actor_role: row.actor_role,
      created_at: row.created_at,
      actor_username: actor?.username ?? null,
      actor_name: actor?.full_name ?? null,
    };
  });

  const total = count ?? 0;

  return {
    rows,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
