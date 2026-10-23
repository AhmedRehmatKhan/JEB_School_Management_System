import { salaryProfileActiveSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { setSalaryProfileActive } from '@/lib/data/payroll';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const caller = await requirePermission(request, 'payroll.manage');
    const { userId } = await params;
    const body = salaryProfileActiveSchema.parse(await request.json());

    await setSalaryProfileActive(userId, body.isActive, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'salary_profile.status_changed',
      entityType: 'salary_profiles',
      entityId: userId,
      after: { is_active: body.isActive },
    });

    return apiOk({ userId });
  } catch (error) {
    return handleApiError(error);
  }
}
