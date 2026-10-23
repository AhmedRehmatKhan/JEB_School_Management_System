import { salaryProfileUpsertSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { listStaffSalaries, upsertSalaryProfile } from '@/lib/data/payroll';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'payroll.read');
    const rows = await listStaffSalaries({ userId: caller.userId, roles: caller.roles });
    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'payroll.manage');
    const body = salaryProfileUpsertSchema.parse(await request.json());

    await upsertSalaryProfile(body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'salary_profile.saved',
      entityType: 'salary_profiles',
      entityId: body.userId,
      after: {
        basic_paisa: body.basicPaisa,
        allowances_paisa: body.allowancesPaisa,
        effective_on: body.effectiveOn || null,
      },
    });

    return apiOk({ userId: body.userId });
  } catch (error) {
    return handleApiError(error);
  }
}
