import { updateUserStatusSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { ApiError } from '@/lib/api/errors';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'users.suspend');
    const { id } = await params;

    if (id === caller.userId) {
      throw new ApiError(400, 'self_action', 'You cannot change your own account status.');
    }

    const body = updateUserStatusSchema.parse(await request.json());
    const admin = createAdminClient();

    const { data: before } = await admin
      .from('profiles')
      .select('status')
      .eq('id', id)
      .maybeSingle();
    if (!before) {
      throw new ApiError(404, 'not_found', 'User not found.');
    }

    const { error } = await admin.from('profiles').update({ status: body.status }).eq('id', id);
    if (error) {
      throw new ApiError(500, 'update_failed', 'Could not update the account status.');
    }

    if (body.status === 'suspended' || body.status === 'archived') {
      await admin.auth.admin.signOut(id, 'global').catch(() => undefined);
    }

    await logAudit(caller, {
      action: 'user.status_changed',
      entityType: 'profiles',
      entityId: id,
      before: { status: before.status },
      after: { status: body.status },
    });

    return apiOk({ id, status: body.status });
  } catch (error) {
    return handleApiError(error);
  }
}
