import { learningResourceUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { deleteLearningResource, updateLearningResource } from '@/lib/data/learning';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'learning.publish');
    const { id } = await params;
    const body = learningResourceUpdateSchema.parse(await request.json());

    await updateLearningResource(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'learning_resource.updated',
      entityType: 'learning_resources',
      entityId: id,
      after: {
        title: body.title,
        is_published: body.isPublished,
      },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'learning.publish');
    const { id } = await params;

    await deleteLearningResource(id, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'learning_resource.deleted',
      entityType: 'learning_resources',
      entityId: id,
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
