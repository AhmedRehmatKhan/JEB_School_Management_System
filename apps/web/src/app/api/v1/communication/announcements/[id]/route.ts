import { announcementUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { deleteAnnouncement, updateAnnouncement } from '@/lib/data/announcements';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'announcements.publish');
    const { id } = await params;
    const body = announcementUpdateSchema.parse(await request.json());

    await updateAnnouncement(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: body.isPublished ? 'announcement.published' : 'announcement.updated',
      entityType: 'announcements',
      entityId: id,
      after: {
        title: body.title,
        class_id: body.classId || null,
        section_id: body.sectionId || null,
        is_published: body.isPublished,
        expires_at: body.expiresAt || null,
      },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'announcements.publish');
    const { id } = await params;

    await deleteAnnouncement(id, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'announcement.deleted',
      entityType: 'announcements',
      entityId: id,
      before: { id },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
