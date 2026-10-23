import { profileUpdateSchema } from '@jeb/shared/schemas';
import { requireCaller } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { ApiError } from '@/lib/api/errors';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requireCaller(request);

    const { data: profile, error } = await caller.client
      .from('profiles')
      .select(
        'id, username, full_name, phone, recovery_email, avatar_path, status, must_change_password, school_id, campus_id, created_at'
      )
      .eq('id', caller.userId)
      .maybeSingle();

    if (error || !profile) {
      throw new ApiError(404, 'not_found', 'Profile not found.');
    }

    const { data: roleRows } = await caller.client
      .from('user_roles')
      .select('role')
      .eq('user_id', caller.userId);

    return apiOk({
      ...profile,
      roles: ((roleRows ?? []) as Array<{ role: string }>).map((row) => row.role),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const caller = await requireCaller(request);
    const body = profileUpdateSchema.parse(await request.json());

    const admin = createAdminClient();

    const { data: before } = await admin
      .from('profiles')
      .select('full_name, phone, recovery_email')
      .eq('id', caller.userId)
      .maybeSingle();

    const update = {
      full_name: body.fullName.trim(),
      phone: body.phone?.trim() ? body.phone.trim() : null,
      recovery_email: body.recoveryEmail?.trim() ? body.recoveryEmail.trim().toLowerCase() : null,
    };

    const { data: profile, error } = await admin
      .from('profiles')
      .update(update)
      .eq('id', caller.userId)
      .select('id, username, full_name, phone, recovery_email')
      .single();

    if (error || !profile) {
      throw new ApiError(500, 'update_failed', 'Could not update your profile.');
    }

    await logAudit(
      { userId: caller.userId },
      {
        action: 'profile.updated_self',
        entityType: 'profiles',
        entityId: caller.userId,
        before: before ?? null,
        after: update,
      }
    );

    return apiOk(profile);
  } catch (error) {
    return handleApiError(error);
  }
}
