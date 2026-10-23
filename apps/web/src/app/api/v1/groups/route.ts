import { studyGroupCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createGroup, listGroups } from '@/lib/data/groups';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'groups.read');
    const rows = await listGroups({ userId: caller.userId, roles: caller.roles });
    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'groups.create');
    const body = studyGroupCreateSchema.parse(await request.json());

    const created = await createGroup(body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'study_group.created',
      entityType: 'study_groups',
      entityId: created.id,
      after: {
        name: body.name,
        subject_id: body.subjectId || null,
        section_id: body.sectionId || null,
        members: body.memberIds.length,
      },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
