import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { markPayrollRunPaid } from '@/lib/data/payroll';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'payroll.manage');
    const { id } = await params;

    await markPayrollRunPaid(id, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'payroll_run.paid',
      entityType: 'payroll_runs',
      entityId: id,
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
