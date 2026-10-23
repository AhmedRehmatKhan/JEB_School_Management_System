import { sectionCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createAcademicSection, listAcademicSections } from '@/lib/data/academics';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'academics.read');
    const rows = await listAcademicSections({ userId: caller.userId, roles: caller.roles });
    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'academics.manage');
    const body = sectionCreateSchema.parse(await request.json());

    const created = await createAcademicSection(body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'section.created',
      entityType: 'sections',
      entityId: created.id,
      after: {
        class_id: body.classId,
        name: body.name,
        capacity: body.capacity,
        class_teacher_id: body.classTeacherId || null,
      },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
