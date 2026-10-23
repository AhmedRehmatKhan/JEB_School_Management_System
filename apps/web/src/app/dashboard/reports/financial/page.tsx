import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { formatCurrency } from '@jeb/shared/utils';
import { getSessionUser, can } from '@/lib/auth/session';
import { getFinancialReport } from '@/lib/data/reports';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = {
  title: 'Financial report',
};

export default async function FinancialReportPage() {
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user, 'reports.financial')) redirect('/dashboard/reports');

  const report = await getFinancialReport({ userId: user.id, roles: user.roles });
  const collectionRate =
    report.totals.billedPaisa > 0
      ? Math.round((report.totals.collectedPaisa / report.totals.billedPaisa) * 1000) / 10
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Financial report"
        description="Current academic year, cancelled invoices excluded, verified payments only."
        back={{ href: '/dashboard/reports', label: 'Back to reports' }}
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Invoices
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            {report.totals.invoiceCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Billed
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            {formatCurrency(report.totals.billedPaisa)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Collected
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-brand-green-700">
            {formatCurrency(report.totals.collectedPaisa)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Outstanding
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-red-600">
            {formatCurrency(report.totals.outstandingPaisa)}
          </p>
        </Card>
      </div>

      <Card className="p-4">
        <p className="text-sm text-slate-600">
          Collection rate:{' '}
          <span className="font-display text-lg font-semibold text-royal-700">
            {collectionRate}%
          </span>
        </p>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Class</th>
                <th className="px-4 py-3 text-right font-semibold">Invoices</th>
                <th className="px-4 py-3 text-right font-semibold">Billed</th>
                <th className="px-4 py-3 text-right font-semibold">Collected</th>
                <th className="px-4 py-3 text-right font-semibold">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No invoices for this academic year.
                  </td>
                </tr>
              ) : (
                report.rows.map((row) => (
                  <tr
                    key={row.classId ?? 'unassigned'}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">{row.className}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{row.invoiceCount}</td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatCurrency(row.billedPaisa)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatCurrency(row.collectedPaisa)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatCurrency(row.outstandingPaisa)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
