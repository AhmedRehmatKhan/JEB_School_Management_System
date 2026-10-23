import { academicClassCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createAcademicClass, listAcademicClasses } from '@/lib/data/academics';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'academics.read');
    const rows = await listAcademicClasses({ userId: caller.userId, roles: caller.roles });
    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'academics.manage');
    const body = academicClassCreateSchema.parse(await request.json());

    const created = await createAcademicClass(body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'academic_class.created',
      entityType: 'classes',
      entityId: created.id,
      after: { name: body.name, level: body.level },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
