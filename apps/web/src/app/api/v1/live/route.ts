import { liveSessionCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createLiveSession, listLiveSessions } from '@/lib/data/live';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'live.join');
    const rows = await listLiveSessions({ userId: caller.userId, roles: caller.roles });
    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'live.create');
    const body = liveSessionCreateSchema.parse(await request.json());

    const created = await createLiveSession(body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'live_session.created',
      entityType: 'live_sessions',
      entityId: created.id,
      after: {
        title: body.title,
        scheduled_start: body.scheduledStart,
        status: body.status,
      },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
