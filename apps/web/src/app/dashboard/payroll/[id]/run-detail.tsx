'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency, parseCurrency } from '@jeb/shared/utils';
import type { PayrollRunDetail, PayrollRunStatus } from '@/lib/data/payroll';

const statusTone: Record<PayrollRunStatus, 'amber' | 'royal' | 'green'> = {
  draft: 'amber',
  approved: 'royal',
  paid: 'green',
};

export function RunDetail({
  run,
  canManage,
  canApprove,
}: {
  run: PayrollRunDetail;
  canManage: boolean;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deductions, setDeductions] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const editable = run.status === 'draft' && canManage;

  function startEdit(payslipId: string, deductionsPaisa: number, currentNote: string | null) {
    setEditingId(payslipId);
    setDeductions((deductionsPaisa / 100).toFixed(2));
    setNote(currentNote ?? '');
    setError(null);
    setSuccess(null);
  }

  async function saveEdit(payslipId: string) {
    setError(null);
    setSuccess(null);
    const deductionsPaisa = parseCurrency(deductions);
    if (deductionsPaisa < 0) {
      setError('Deductions cannot be negative.');
      return;
    }

    setSaving(true);
    const response = await fetch(`/api/v1/payroll/payslips/${payslipId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deductionsPaisa, note }),
    });
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not update the payslip.');
      return;
    }
    setSuccess('Payslip updated.');
    setEditingId(null);
    router.refresh();
  }

  async function act(action: 'approve' | 'paid') {
    setError(null);
    setSuccess(null);
    setSaving(true);
    const response = await fetch(`/api/v1/payroll/runs/${run.id}/${action}`, { method: 'POST' });
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not update the payroll run.');
      return;
    }
    setSuccess(action === 'approve' ? 'Payroll run approved.' : 'Payroll run marked as paid.');
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Summary"
          action={<Badge tone={statusTone[run.status]}>{run.status}</Badge>}
        />
        {error ? (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}
        {success ? (
          <div className="mb-3 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
            {success}
          </div>
        ) : null}
        <dl className="grid gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Staff</dt>
            <dd className="mt-1 text-lg font-semibold text-slate-900">{run.payslips.length}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Total net</dt>
            <dd className="mt-1 text-lg font-semibold text-slate-900">
              {formatCurrency(run.totalNetPaisa)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Approved</dt>
            <dd className="mt-1 text-sm text-slate-700">
              {run.approvedAt ? new Date(run.approvedAt).toLocaleString('en-PK') : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Paid</dt>
            <dd className="mt-1 text-sm text-slate-700">
              {run.paidAt ? new Date(run.paidAt).toLocaleString('en-PK') : '—'}
            </dd>
          </div>
        </dl>
        {run.note ? <p className="mt-4 text-sm text-slate-600">Note: {run.note}</p> : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {run.status === 'draft' && canApprove ? (
            <Button onClick={() => void act('approve')} disabled={saving}>
              Approve run
            </Button>
          ) : null}
          {run.status === 'approved' && canManage ? (
            <Button onClick={() => void act('paid')} disabled={saving}>
              Mark as paid
            </Button>
          ) : null}
          {run.status === 'draft' && !canApprove ? (
            <p className="text-sm text-slate-500">Awaiting admin approval.</p>
          ) : null}
          {run.status === 'paid' ? (
            <p className="text-sm text-slate-500">This run is closed.</p>
          ) : null}
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Payslips"
          description={
            editable
              ? 'Deductions and notes can be adjusted while the run is a draft.'
              : 'Snapshotted at run creation.'
          }
        />
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Staff</th>
                <th className="px-4 py-3 text-right font-semibold">Basic</th>
                <th className="px-4 py-3 text-right font-semibold">Allowances</th>
                <th className="px-4 py-3 text-right font-semibold">Deductions</th>
                <th className="px-4 py-3 text-right font-semibold">Net pay</th>
                {editable ? <th className="px-4 py-3 font-semibold" /> : null}
              </tr>
            </thead>
            <tbody>
              {run.payslips.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No payslips in this run.
                  </td>
                </tr>
              ) : (
                run.payslips.map((payslip) => {
                  const editing = editingId === payslip.id;
                  return (
                    <tr
                      key={payslip.id}
                      className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{payslip.fullName}</p>
                        <p className="text-xs text-slate-500">@{payslip.username}</p>
                        {editing ? (
                          <Input
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder="Note"
                            className="mt-2"
                            aria-label="Payslip note"
                          />
                        ) : payslip.note ? (
                          <p className="text-xs text-slate-400">{payslip.note}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {formatCurrency(payslip.basicPaisa)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {formatCurrency(payslip.allowancesPaisa)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        {editing ? (
                          <Input
                            value={deductions}
                            onChange={(event) => setDeductions(event.target.value)}
                            className="ml-auto max-w-32 text-right"
                            aria-label="Deductions"
                          />
                        ) : (
                          formatCurrency(payslip.deductionsPaisa)
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900">
                        {formatCurrency(payslip.netPaisa)}
                      </td>
                      {editable ? (
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-2">
                            {editing ? (
                              <>
                                <Button
                                  size="sm"
                                  onClick={() => void saveEdit(payslip.id)}
                                  disabled={saving}
                                >
                                  Save
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEditingId(null)}
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  startEdit(payslip.id, payslip.deductionsPaisa, payslip.note)
                                }
                              >
                                Edit
                              </Button>
                            )}
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
