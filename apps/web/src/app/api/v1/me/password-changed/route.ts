import { requireCaller } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { ApiError } from '@/lib/api/errors';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const caller = await requireCaller(request);
    const admin = createAdminClient();

    const { data: profile, error } = await admin
      .from('profiles')
      .select('id, must_change_password')
      .eq('id', caller.userId)
      .maybeSingle();

    if (error || !profile) {
      throw new ApiError(404, 'not_found', 'Profile not found.');
    }

    if (profile.must_change_password) {
      const { error: updateError } = await admin
        .from('profiles')
        .update({ must_change_password: false })
        .eq('id', caller.userId);

      if (updateError) {
        throw new ApiError(500, 'update_failed', 'Could not finalize the password change.');
      }

      await logAudit(
        { userId: caller.userId },
        {
          action: 'password.changed_self',
          entityType: 'profiles',
          entityId: caller.userId,
        }
      );
    }

    return apiOk({ finalized: true });
  } catch (error) {
    return handleApiError(error);
  }
}
