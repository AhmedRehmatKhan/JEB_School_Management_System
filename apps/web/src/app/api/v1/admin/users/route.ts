import { createUserSchema, paginationSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { ApiError } from '@/lib/api/errors';
import { getUsernameExists, listUsers } from '@/lib/data/users';
import { createAdminClient } from '@/lib/supabase/admin';
import { deriveAuthEmail } from '@jeb/shared/utils';
import { generateTempPassword } from '@/lib/api/password';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'users.read');
    const admin = createAdminClient();
    const { data: callerProfile } = await admin
      .from('profiles')
      .select('campus_id')
      .eq('id', caller.userId)
      .maybeSingle();

    const url = new URL(request.url);
    const params = paginationSchema.parse({
      page: url.searchParams.get('page') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined,
      search: url.searchParams.get('search') ?? undefined,
    });

    const status = url.searchParams.get('status') ?? undefined;
    const role = url.searchParams.get('role') ?? undefined;

    const result = await listUsers({
      page: params.page,
      limit: params.limit,
      search: params.search,
      status: status as never,
      role: role as never,
      campusId: callerProfile?.campus_id ?? null,
    });

    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'users.create');
    const body = createUserSchema.parse(await request.json());

    const username = body.username.toLowerCase().trim();

    if (await getUsernameExists(username)) {
      throw new ApiError(409, 'username_taken', 'That username is already in use.');
    }

    const admin = createAdminClient();

    const { data: callerProfile } = await admin
      .from('profiles')
      .select('school_id, campus_id')
      .eq('id', caller.userId)
      .maybeSingle();

    if (!callerProfile) {
      throw new ApiError(500, 'internal_error', 'Could not resolve your school.');
    }

    const campusId = callerProfile.campus_id ?? body.campusId ?? null;
    if (!campusId) {
      throw new ApiError(400, 'campus_required', 'Choose a campus for this account.');
    }

    const { data: campus } = await admin
      .from('campuses')
      .select('id, school_id')
      .eq('id', campusId)
      .maybeSingle();

    if (!campus || campus.school_id !== callerProfile.school_id) {
      throw new ApiError(400, 'invalid_campus', 'That campus does not belong to your school.');
    }

    const tempPassword =
      body.temporaryPassword && body.temporaryPassword.length >= 10
        ? body.temporaryPassword
        : generateTempPassword();
    const generatedPassword = !body.temporaryPassword || body.temporaryPassword.length < 10;

    const email = deriveAuthEmail(username);

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      app_metadata: { role: body.role, school_id: callerProfile.school_id, campus_id: campusId },
    });

    if (createError || !created.user) {
      const message = createError?.message ?? 'Could not create the account.';
      const alreadyExists = /already|registered|exists/i.test(message);
      throw new ApiError(
        alreadyExists ? 409 : 500,
        alreadyExists ? 'email_taken' : 'create_failed',
        message
      );
    }

    const newUserId = created.user.id;

    const { error: profileError } = await admin.from('profiles').insert({
      id: newUserId,
      school_id: callerProfile.school_id,
      campus_id: campusId,
      username,
      full_name: body.fullName.trim(),
      phone: body.phone?.trim() ? body.phone.trim() : null,
      recovery_email: body.recoveryEmail?.trim() ? body.recoveryEmail.trim().toLowerCase() : null,
      status: 'active',
      must_change_password: true,
    });

    if (profileError) {
      await admin.auth.admin.deleteUser(newUserId);
      throw new ApiError(
        500,
        'create_failed',
        `Could not create the profile: ${profileError.message}`
      );
    }

    const { error: roleError } = await admin.from('user_roles').insert({
      user_id: newUserId,
      role: body.role,
      granted_by: caller.userId,
    });

    if (roleError) {
      await admin.from('profiles').delete().eq('id', newUserId);
      await admin.auth.admin.deleteUser(newUserId);
      throw new ApiError(500, 'create_failed', `Could not assign the role: ${roleError.message}`);
    }

    await logAudit(caller, {
      action: 'user.created',
      entityType: 'profiles',
      entityId: newUserId,
      after: { username, full_name: body.fullName.trim(), role: body.role },
    });

    return apiOk(
      {
        id: newUserId,
        username,
        tempPassword: generatedPassword ? tempPassword : null,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
