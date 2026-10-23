import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { getInvoiceOrThrow, refundPayment } from '@/lib/data/fees';

export const dynamic = 'force-dynamic';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'fees.manage');
    const { id } = await context.params;

    const result = await refundPayment(id, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'payment.refunded',
      entityType: 'fee_payments',
      entityId: id,
      after: { invoice_id: result.invoiceId, status: 'refunded' },
    });

    const invoice = await getInvoiceOrThrow(result.invoiceId);
    return apiOk(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}
