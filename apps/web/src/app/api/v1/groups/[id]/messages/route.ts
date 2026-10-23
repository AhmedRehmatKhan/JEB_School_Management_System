import { groupMessageCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createGroupMessage } from '@/lib/data/groups';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'groups.message');
    const { id } = await params;
    const body = groupMessageCreateSchema.parse(await request.json());

    const created = await createGroupMessage(id, body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'study_group.message_sent',
      entityType: 'study_group_messages',
      entityId: created.id,
      after: { group_id: id },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
