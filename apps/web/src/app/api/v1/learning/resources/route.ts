import { learningResourceCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createLearningResource, listLearningResources } from '@/lib/data/learning';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'learning.read');

    const url = new URL(request.url);
    const rows = await listLearningResources(
      { userId: caller.userId, roles: caller.roles },
      {
        classId: url.searchParams.get('classId') ?? undefined,
        subjectId: url.searchParams.get('subjectId') ?? undefined,
        search: url.searchParams.get('search') ?? undefined,
      }
    );

    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'learning.publish');
    const body = learningResourceCreateSchema.parse(await request.json());

    const resource = await createLearningResource(body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'learning_resource.created',
      entityType: 'learning_resources',
      entityId: resource.id,
      after: {
        title: body.title,
        class_id: body.classId || null,
        subject_id: body.subjectId || null,
        file_name: body.fileName,
        is_published: body.isPublished,
      },
    });

    return apiOk(resource, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
