import { resetPasswordSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { ApiError } from '@/lib/api/errors';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateTempPassword } from '@/lib/api/password';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'users.reset_password');
    const { id } = await params;

    const body = resetPasswordSchema.parse(await request.json().catch(() => ({})));

    const tempPassword =
      body.temporaryPassword && body.temporaryPassword.length >= 10
        ? body.temporaryPassword
        : generateTempPassword();
    const generatedPassword = !body.temporaryPassword || body.temporaryPassword.length < 10;

    const admin = createAdminClient();

    const { data: profile } = await admin
      .from('profiles')
      .select('username')
      .eq('id', id)
      .maybeSingle();
    if (!profile) {
      throw new ApiError(404, 'not_found', 'User not found.');
    }

    const { error: authError } = await admin.auth.admin.updateUserById(id, {
      password: tempPassword,
    });
    if (authError) {
      throw new ApiError(500, 'reset_failed', authError.message);
    }

    const { error: profileError } = await admin
      .from('profiles')
      .update({ must_change_password: true })
      .eq('id', id);
    if (profileError) {
      throw new ApiError(500, 'reset_failed', 'Password was reset but the flag could not be set.');
    }

    await logAudit(caller, {
      action: 'user.password_reset',
      entityType: 'profiles',
      entityId: id,
    });

    return apiOk({
      id,
      username: profile.username,
      tempPassword: generatedPassword ? tempPassword : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
