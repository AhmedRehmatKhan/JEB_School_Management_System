import { subjectUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { updateAcademicSubject } from '@/lib/data/academics';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'academics.manage');
    const { id } = await params;
    const body = subjectUpdateSchema.parse(await request.json());

    await updateAcademicSubject(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'subject.updated',
      entityType: 'subjects',
      entityId: id,
      after: { name: body.name, is_active: body.isActive },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
