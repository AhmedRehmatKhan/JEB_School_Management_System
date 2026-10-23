import { subjectCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createAcademicSubject, listAcademicSubjects } from '@/lib/data/academics';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'academics.read');
    const rows = await listAcademicSubjects({ userId: caller.userId, roles: caller.roles });
    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'academics.manage');
    const body = subjectCreateSchema.parse(await request.json());

    const created = await createAcademicSubject(body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'subject.created',
      entityType: 'subjects',
      entityId: created.id,
      after: { code: body.code, name: body.name },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
