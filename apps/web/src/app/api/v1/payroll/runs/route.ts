import { payrollRunCreateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createPayrollRun, listPayrollRuns } from '@/lib/data/payroll';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'payroll.read');
    const rows = await listPayrollRuns({ userId: caller.userId, roles: caller.roles });
    return apiOk({ rows });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'payroll.manage');
    const body = payrollRunCreateSchema.parse(await request.json());

    const created = await createPayrollRun(body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'payroll_run.created',
      entityType: 'payroll_runs',
      entityId: created.id,
      after: {
        period_year: body.periodYear,
        period_month: body.periodMonth,
        note: body.note || null,
      },
    });

    return apiOk(created, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
