import { invoiceUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { getInvoiceForViewer, updateInvoice } from '@/lib/data/fees';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'fees.read');
    const { id } = await context.params;
    const invoice = await getInvoiceForViewer(id, {
      userId: caller.userId,
      roles: caller.roles,
    });
    return apiOk(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'fees.manage');
    const { id } = await context.params;
    const body = invoiceUpdateSchema.parse(await request.json());

    const invoice = await updateInvoice(id, body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: body.status === 'cancelled' ? 'invoice.cancelled' : 'invoice.updated',
      entityType: 'student_invoices',
      entityId: id,
      after: {
        title: invoice.title,
        amount_paisa: invoice.amountPaisa,
        discount_paisa: invoice.discountPaisa,
        due_date: invoice.dueDate,
        status: invoice.status,
      },
    });

    return apiOk(invoice);
  } catch (error) {
    return handleApiError(error);
  }
}
