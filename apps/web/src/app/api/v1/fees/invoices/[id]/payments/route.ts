import { paymentRecordSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { recordPayment } from '@/lib/data/fees';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'fees.manage');
    const { id } = await context.params;
    const body = paymentRecordSchema.parse(await request.json());

    const invoice = await recordPayment(id, body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    const latest = invoice.payments[0];

    await logAudit(caller, {
      action: 'payment.recorded',
      entityType: 'fee_payments',
      entityId: latest?.id ?? id,
      after: {
        invoice_id: id,
        invoice_no: invoice.invoiceNo,
        receipt_no: latest?.receiptNo,
        amount_paisa: body.amountPaisa,
        method: body.method,
        balance_paisa: invoice.balancePaisa,
      },
    });

    return apiOk(invoice, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
