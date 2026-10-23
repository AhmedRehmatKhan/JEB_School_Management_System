import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { getInvoiceForViewer } from '@/lib/data/fees';
import { formatCurrency, formatDate } from '@jeb/shared/utils';
import { Badge, Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { invoiceStatusLabel, invoiceTone } from '@/lib/fees-labels';
import { InvoiceDetailClient } from './invoice-detail';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await getSessionUser();
  if (!user) return { title: 'Invoice' };

  try {
    const { id } = await params;
    const invoice = await getInvoiceForViewer(id, { userId: user.id, roles: user.roles });
    return { title: invoice.invoiceNo };
  } catch {
    return { title: 'Invoice' };
  }
}

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'fees.read')) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const viewer = { userId: user.id, roles: user.roles };

  let invoice;
  try {
    invoice = await getInvoiceForViewer(id, viewer);
  } catch {
    notFound();
  }

  const canManage = can(user, 'fees.manage');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Invoice"
        title={invoice.invoiceNo}
        meta={<Badge tone={invoiceTone(invoice)}>{invoiceStatusLabel(invoice)}</Badge>}
        description={
          <>
            {invoice.title} ·{' '}
            <Link
              href={`/dashboard/students/${invoice.studentId}`}
              className="text-royal-700 hover:underline"
            >
              {invoice.studentName}
            </Link>{' '}
            ({invoice.studentCode}
            {invoice.className
              ? ` · ${invoice.className}${invoice.sectionName ? ` — ${invoice.sectionName}` : ''}`
              : ''}
            )
          </>
        }
        back={{ href: '/dashboard/fees', label: 'Back to fees' }}
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Net amount
          </p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-900">
            {formatCurrency(invoice.netPaisa)}
          </p>
          {invoice.discountPaisa > 0 ? (
            <p className="text-xs text-slate-500">
              after {formatCurrency(invoice.discountPaisa)} discount
            </p>
          ) : null}
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Paid
          </p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-brand-green-700">
            {formatCurrency(invoice.paidPaisa)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Balance
          </p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-royal-700">
            {formatCurrency(invoice.balancePaisa)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Due date
          </p>
          <p
            className={`mt-2 font-display text-2xl font-semibold tracking-tight ${
              invoice.isOverdue ? 'text-red-600' : 'text-slate-900'
            }`}
          >
            {formatDate(invoice.dueDate)}
          </p>
          {invoice.isOverdue ? <p className="text-xs text-red-600">Past due</p> : null}
        </Card>
      </div>

      <InvoiceDetailClient invoice={invoice} canManage={canManage} />
    </div>
  );
}
