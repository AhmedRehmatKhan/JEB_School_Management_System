import { announcementCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createAnnouncement, listAnnouncements } from '@/lib/data/announcements';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'announcements.publish');

    const url = new URL(request.url);
    const rows = await listAnnouncements(
      { userId: caller.userId, roles: caller.roles },
      {
        search: url.searchParams.get('search') ?? undefined,
        status: url.searchParams.get('status') ?? undefined,
        classId: url.searchParams.get('classId') ?? undefined,
      }
    );

    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'announcements.publish');
    const body = announcementCreateSchema.parse(await request.json());

    const announcement = await createAnnouncement(body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'announcement.created',
      entityType: 'announcements',
      entityId: announcement.id,
      after: {
        title: body.title,
        class_id: body.classId || null,
        section_id: body.sectionId || null,
        is_published: body.isPublished,
        expires_at: body.expiresAt || null,
      },
    });

    return apiOk(announcement, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
