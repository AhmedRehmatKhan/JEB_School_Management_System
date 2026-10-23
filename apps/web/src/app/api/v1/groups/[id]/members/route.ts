import { z } from 'zod';
import { groupMemberAddSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { addGroupMembers, removeGroupMember } from '@/lib/data/groups';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'groups.manage');
    const { id } = await params;
    const body = groupMemberAddSchema.parse(await request.json());

    const result = await addGroupMembers(id, body.userIds, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'study_group.member_added',
      entityType: 'study_groups',
      entityId: id,
      after: { user_ids: body.userIds },
    });

    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'groups.manage');
    const { id } = await params;
    const userId = z
      .string()
      .uuid('Choose a member')
      .parse(new URL(request.url).searchParams.get('userId'));

    await removeGroupMember(id, userId, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'study_group.member_removed',
      entityType: 'study_groups',
      entityId: id,
      after: { user_id: userId },
    });

    return apiOk({ id, userId });
  } catch (error) {
    return handleApiError(error);
  }
}
