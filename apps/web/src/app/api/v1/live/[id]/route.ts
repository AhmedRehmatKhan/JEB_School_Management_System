import { liveSessionUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { updateLiveSession } from '@/lib/data/live';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'live.manage');
    const { id } = await params;
    const body = liveSessionUpdateSchema.parse(await request.json());

    await updateLiveSession(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'live_session.updated',
      entityType: 'live_sessions',
      entityId: id,
      after: {
        title: body.title,
        scheduled_start: body.scheduledStart,
        status: body.status,
      },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
