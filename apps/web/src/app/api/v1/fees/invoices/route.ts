import { invoiceCreateSchema, paginationSchema } from '@jeb/shared/schemas';
import { INVOICE_STATUS } from '@jeb/shared/constants';
import type { InvoiceStatus } from '@jeb/shared/constants';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createInvoice, listInvoices } from '@/lib/data/fees';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'fees.read');

    const url = new URL(request.url);
    const params = paginationSchema.parse({
      page: url.searchParams.get('page') ?? undefined,
      limit: url.searchParams.get('limit') ?? undefined,
      search: url.searchParams.get('search') ?? undefined,
    });

    const statusParam = url.searchParams.get('status') ?? undefined;
    const status =
      statusParam && (INVOICE_STATUS as readonly string[]).includes(statusParam)
        ? (statusParam as InvoiceStatus)
        : undefined;

    const result = await listInvoices({
      viewer: { userId: caller.userId, roles: caller.roles },
      page: params.page,
      limit: params.limit,
      search: params.search,
      status,
      classId: url.searchParams.get('classId') ?? undefined,
      studentId: url.searchParams.get('studentId') ?? undefined,
      overdueOnly: url.searchParams.get('overdue') === '1',
    });

    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'fees.manage');
    const body = invoiceCreateSchema.parse(await request.json());

    const invoice = await createInvoice(body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'invoice.created',
      entityType: 'student_invoices',
      entityId: invoice.id,
      after: {
        invoice_no: invoice.invoiceNo,
        student_id: invoice.studentId,
        title: invoice.title,
        amount_paisa: invoice.amountPaisa,
        discount_paisa: invoice.discountPaisa,
        due_date: invoice.dueDate,
      },
    });

    return apiOk(invoice, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
