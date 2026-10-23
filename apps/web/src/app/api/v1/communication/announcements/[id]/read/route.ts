import { getCallerContext } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/errors';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { markAnnouncementRead } from '@/lib/data/announcements';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await getCallerContext(request);
    if (!caller) {
      throw new ApiError(401, 'unauthorized', 'You must be signed in.');
    }
    const { id } = await params;

    await markAnnouncementRead(id, { userId: caller.userId, roles: caller.roles });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
