import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { approvePayrollRun } from '@/lib/data/payroll';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'payroll.approve');
    const { id } = await params;

    await approvePayrollRun(id, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'payroll_run.approved',
      entityType: 'payroll_runs',
      entityId: id,
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
