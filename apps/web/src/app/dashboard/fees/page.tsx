import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Banknote, ClipboardList, Plus } from 'lucide-react';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { getFeesSummary, listInvoices } from '@/lib/data/fees';
import { getSchoolIdForUser, listClasses } from '@/lib/data/reference';
import { INVOICE_STATUS, type InvoiceStatus } from '@jeb/shared/constants';
import { formatCurrency } from '@jeb/shared/utils';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { FeesManager } from './fees-manager';

export const metadata: Metadata = {
  title: 'Fees',
};

export default async function FeesPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    classId?: string;
    overdue?: string;
  }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'fees.read')) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? '1', 10) || 1);
  const search = params.search?.trim() || undefined;
  const status =
    params.status && (INVOICE_STATUS as readonly string[]).includes(params.status)
      ? (params.status as InvoiceStatus)
      : undefined;

  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = await getSchoolIdForUser(user.id);

  const [summary, result, classes] = await Promise.all([
    getFeesSummary(viewer),
    listInvoices({
      viewer,
      page,
      limit: 20,
      search,
      status,
      classId: params.classId || undefined,
      overdueOnly: params.overdue === '1',
    }),
    listClasses(schoolId),
  ]);

  const canManage = can(user, 'fees.manage');

  const summaryCards = [
    {
      label: 'Collected this month',
      value: formatCurrency(summary.collectedThisMonthPaisa),
      hint: `Today ${formatCurrency(summary.collectedTodayPaisa)}`,
      tone: 'text-brand-green-700',
    },
    {
      label: 'Outstanding',
      value: formatCurrency(summary.outstandingPaisa),
      hint: `${summary.outstandingCount} open invoice${summary.outstandingCount === 1 ? '' : 's'}`,
      tone: 'text-royal-700',
    },
    {
      label: 'Overdue',
      value: formatCurrency(summary.overduePaisa),
      hint: `${summary.overdueCount} invoice${summary.overdueCount === 1 ? '' : 's'} past due`,
      tone: 'text-red-600',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Fees"
        description="Invoices, payments, and outstanding balances for the current academic year."
        actions={
          <>
            <Link href="/dashboard/fees/structures">
              <Button variant="secondary">
                <ClipboardList className="h-4 w-4" aria-hidden />
                Fee setup
              </Button>
            </Link>
            {canManage ? (
              <Link href="/dashboard/fees/new">
                <Button>
                  <Plus className="h-4 w-4" aria-hidden />
                  New invoice
                </Button>
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {summaryCards.map((card) => (
          <Card key={card.label} className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <Banknote className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                {card.label}
              </p>
              <p className={`mt-1 font-display text-xl font-semibold tracking-tight ${card.tone}`}>
                {card.value}
              </p>
              <p className="text-xs text-slate-500">{card.hint}</p>
            </div>
          </Card>
        ))}
      </div>

      <FeesManager
        initialData={result}
        classes={classes}
        filters={{
          search: params.search ?? '',
          status: params.status ?? '',
          classId: params.classId ?? '',
          overdue: params.overdue === '1',
        }}
      />
    </div>
  );
}
