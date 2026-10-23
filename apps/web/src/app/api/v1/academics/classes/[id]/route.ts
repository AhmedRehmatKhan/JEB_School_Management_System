import { academicClassUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { updateAcademicClass } from '@/lib/data/academics';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'academics.manage');
    const { id } = await params;
    const body = academicClassUpdateSchema.parse(await request.json());

    await updateAcademicClass(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'academic_class.updated',
      entityType: 'classes',
      entityId: id,
      after: { name: body.name },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
