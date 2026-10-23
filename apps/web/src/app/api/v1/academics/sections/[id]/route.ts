import { sectionUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { updateAcademicSection } from '@/lib/data/academics';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'academics.manage');
    const { id } = await params;
    const body = sectionUpdateSchema.parse(await request.json());

    await updateAcademicSection(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'section.updated',
      entityType: 'sections',
      entityId: id,
      after: {
        name: body.name,
        capacity: body.capacity,
        class_teacher_id: body.classTeacherId || null,
      },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
