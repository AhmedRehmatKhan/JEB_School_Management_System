import { Badge, Card, CardHeader } from '@/components/ui/card';
import type { MyPayslipRow } from '@/lib/data/payroll';
import { formatCurrency, formatDate } from '@jeb/shared/utils';

const statusTone = {
  draft: 'amber',
  approved: 'royal',
  paid: 'green',
} as const;

export function MyPayslips({ payslips }: { payslips: MyPayslipRow[] }) {
  return (
    <Card>
      <CardHeader title="Payslips" description="Net pay for each processed month." />
      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
              <th className="px-4 py-3 font-semibold">Month</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Basic</th>
              <th className="px-4 py-3 text-right font-semibold">Allowances</th>
              <th className="px-4 py-3 text-right font-semibold">Deductions</th>
              <th className="px-4 py-3 text-right font-semibold">Net pay</th>
              <th className="px-4 py-3 font-semibold">Paid</th>
            </tr>
          </thead>
          <tbody>
            {payslips.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  No payslips yet. They appear here once payroll is processed.
                </td>
              </tr>
            ) : (
              payslips.map((payslip) => (
                <tr
                  key={payslip.id}
                  className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                >
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {new Date(payslip.periodYear, payslip.periodMonth - 1).toLocaleDateString(
                      'en-PK',
                      { month: 'long', year: 'numeric' }
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={statusTone[payslip.runStatus]}>{payslip.runStatus}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {formatCurrency(payslip.basicPaisa)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {formatCurrency(payslip.allowancesPaisa)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600">
                    {formatCurrency(payslip.deductionsPaisa)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-900">
                    {formatCurrency(payslip.netPaisa)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {payslip.paidAt ? formatDate(payslip.paidAt) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
