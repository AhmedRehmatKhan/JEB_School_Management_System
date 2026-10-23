import { studyGroupUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { getGroupDetail, updateGroup } from '@/lib/data/groups';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'groups.read');
    const { id } = await params;
    const group = await getGroupDetail(id, { userId: caller.userId, roles: caller.roles });
    return apiOk(group);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'groups.manage');
    const { id } = await params;
    const body = studyGroupUpdateSchema.parse(await request.json());

    await updateGroup(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'study_group.updated',
      entityType: 'study_groups',
      entityId: id,
      after: {
        name: body.name,
        subject_id: body.subjectId || null,
        section_id: body.sectionId || null,
        is_archived: body.isArchived,
      },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
