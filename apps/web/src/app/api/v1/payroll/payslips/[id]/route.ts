import { payslipUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { updatePayslip } from '@/lib/data/payroll';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'payroll.manage');
    const { id } = await params;
    const body = payslipUpdateSchema.parse(await request.json());

    await updatePayslip(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'payslip.updated',
      entityType: 'payslips',
      entityId: id,
      after: { deductions_paisa: body.deductionsPaisa, note: body.note || null },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
