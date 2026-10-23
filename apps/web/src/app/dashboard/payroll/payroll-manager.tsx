'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { formatCurrency, formatDate, parseCurrency } from '@jeb/shared/utils';
import type { PayrollRunRow, PayrollRunStatus, StaffSalaryRow } from '@/lib/data/payroll';

type Tab = 'salaries' | 'runs';

const statusTone: Record<PayrollRunStatus, 'amber' | 'royal' | 'green'> = {
  draft: 'amber',
  approved: 'royal',
  paid: 'green',
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function periodLabel(year: number, month: number): string {
  return `${MONTHS[month - 1] ?? month} ${year}`;
}

export function PayrollManager({
  salaries,
  runs,
  canManage,
  canApprove,
}: {
  salaries: StaffSalaryRow[];
  runs: PayrollRunRow[];
  canManage: boolean;
  canApprove: boolean;
}) {
  const [tab, setTab] = useState<Tab>('salaries');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'salaries', label: 'Staff salaries', count: salaries.length },
            { key: 'runs', label: 'Payroll runs', count: runs.length },
          ] as { key: Tab; label: string; count: number }[]
        ).map((entry) => (
          <button
            key={entry.key}
            type="button"
            onClick={() => setTab(entry.key)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              tab === entry.key
                ? 'bg-royal-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-royal-50'
            }`}
          >
            {entry.label}
            <span
              className={`rounded-full px-1.5 text-xs ${tab === entry.key ? 'bg-white/20' : 'bg-slate-100'}`}
            >
              {entry.count}
            </span>
          </button>
        ))}
      </div>

      {tab === 'salaries' ? <SalariesPanel salaries={salaries} canManage={canManage} /> : null}
      {tab === 'runs' ? (
        <RunsPanel runs={runs} canManage={canManage} canApprove={canApprove} />
      ) : null}
    </div>
  );
}

function Feedback({ error, success }: { error: string | null; success: string | null }) {
  return (
    <>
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
    </>
  );
}

function SalariesPanel({
  salaries,
  canManage,
}: {
  salaries: StaffSalaryRow[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [basic, setBasic] = useState('');
  const [allowances, setAllowances] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function startEdit(row: StaffSalaryRow) {
    setEditingId(row.userId);
    setBasic(row.basicPaisa !== null ? (row.basicPaisa / 100).toFixed(2) : '');
    setAllowances(row.allowancesPaisa !== null ? (row.allowancesPaisa / 100).toFixed(2) : '');
    setNotes(row.notes ?? '');
    setError(null);
    setSuccess(null);
  }

  async function save(userId: string) {
    setError(null);
    setSuccess(null);

    const basicPaisa = parseCurrency(basic);
    const allowancesPaisa = parseCurrency(allowances);
    if (basicPaisa <= 0) {
      setError('Enter a basic salary greater than zero.');
      return;
    }

    setSaving(true);
    const response = await fetch('/api/v1/payroll/salaries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, basicPaisa, allowancesPaisa, notes }),
    });
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not save the salary.');
      return;
    }
    setSuccess('Salary saved.');
    setEditingId(null);
    router.refresh();
  }

  async function toggleActive(row: StaffSalaryRow, isActive: boolean) {
    setError(null);
    setSuccess(null);
    setSaving(true);
    const response = await fetch(`/api/v1/payroll/salaries/${row.userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive }),
    });
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not update the salary status.');
      return;
    }
    setSuccess(
      isActive ? `${row.fullName} added to payroll.` : `${row.fullName} excluded from payroll.`
    );
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title="Staff salaries"
        description="Basic + allowances included in each monthly payroll run."
      />
      <Feedback error={error} success={success} />

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
              <th className="px-4 py-3 font-semibold">Staff</th>
              <th className="px-4 py-3 text-right font-semibold">Basic</th>
              <th className="px-4 py-3 text-right font-semibold">Allowances</th>
              <th className="px-4 py-3 text-right font-semibold">Gross</th>
              <th className="px-4 py-3 font-semibold">In payroll</th>
              {canManage ? <th className="px-4 py-3 font-semibold" /> : null}
            </tr>
          </thead>
          <tbody>
            {salaries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                  No teachers found.
                </td>
              </tr>
            ) : (
              salaries.map((row) => {
                const editing = editingId === row.userId;
                const gross = (row.basicPaisa ?? 0) + (row.allowancesPaisa ?? 0);
                return (
                  <tr
                    key={row.userId}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{row.fullName}</p>
                      <p className="text-xs text-slate-500">@{row.username}</p>
                      {editing ? (
                        <div className="mt-2">
                          <Label htmlFor={`notes-${row.userId}`}>Notes</Label>
                          <Input
                            id={`notes-${row.userId}`}
                            value={notes}
                            onChange={(event) => setNotes(event.target.value)}
                            placeholder="Optional"
                          />
                        </div>
                      ) : row.notes ? (
                        <p className="text-xs text-slate-400">{row.notes}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {editing ? (
                        <Input
                          value={basic}
                          onChange={(event) => setBasic(event.target.value)}
                          className="ml-auto max-w-32 text-right"
                          aria-label="Basic salary"
                        />
                      ) : row.basicPaisa !== null ? (
                        formatCurrency(row.basicPaisa)
                      ) : (
                        <span className="text-slate-400">Not set</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {editing ? (
                        <Input
                          value={allowances}
                          onChange={(event) => setAllowances(event.target.value)}
                          className="ml-auto max-w-32 text-right"
                          aria-label="Allowances"
                        />
                      ) : row.allowancesPaisa !== null ? (
                        formatCurrency(row.allowancesPaisa)
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {row.hasProfile ? (
                        formatCurrency(gross)
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {row.hasProfile ? (
                        <Badge tone={row.isActive ? 'green' : 'slate'}>
                          {row.isActive ? 'Active' : 'Excluded'}
                        </Badge>
                      ) : (
                        <Badge tone="slate">No profile</Badge>
                      )}
                    </td>
                    {canManage ? (
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          {editing ? (
                            <>
                              <Button
                                size="sm"
                                onClick={() => void save(row.userId)}
                                disabled={saving}
                              >
                                Save
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button variant="ghost" size="sm" onClick={() => startEdit(row)}>
                                {row.hasProfile ? 'Edit' : 'Set salary'}
                              </Button>
                              {row.hasProfile ? (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => void toggleActive(row, !row.isActive)}
                                  disabled={saving}
                                >
                                  {row.isActive ? 'Exclude' : 'Include'}
                                </Button>
                              ) : null}
                            </>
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
  );
}

function RunsPanel({
  runs,
  canManage,
  canApprove,
}: {
  runs: PayrollRunRow[];
  canManage: boolean;
  canApprove: boolean;
}) {
  const router = useRouter();
  const now = new Date();
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    const response = await fetch('/api/v1/payroll/runs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ periodYear: Number(year), periodMonth: Number(month), note }),
    });
    setSaving(false);
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not create the payroll run.');
      return;
    }
    setSuccess(`Draft payroll run created for ${periodLabel(Number(year), Number(month))}.`);
    setNote('');
    router.refresh();
  }

  async function act(run: PayrollRunRow, action: 'approve' | 'paid') {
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
    setSuccess(
      action === 'approve'
        ? `${periodLabel(run.periodYear, run.periodMonth)} approved.`
        : `${periodLabel(run.periodYear, run.periodMonth)} marked as paid.`
    );
    router.refresh();
  }

  const years: number[] = [];
  for (let y = now.getFullYear() - 1; y <= now.getFullYear() + 1; y += 1) years.push(y);

  return (
    <div className="space-y-4">
      {canManage ? (
        <Card>
          <CardHeader
            title="New payroll run"
            description="Payslips are generated from active salary profiles."
          />
          <Feedback error={error} success={success} />
          <form onSubmit={create} className="flex flex-wrap items-end gap-3">
            <div>
              <Label htmlFor="run-month">Month</Label>
              <select
                id="run-month"
                value={month}
                onChange={(event) => setMonth(event.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
              >
                {MONTHS.map((name, index) => (
                  <option key={name} value={index + 1}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-28">
              <Label htmlFor="run-year">Year</Label>
              <select
                id="run-year"
                value={year}
                onChange={(event) => setYear(event.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
              >
                {years.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-full sm:w-64">
              <Label htmlFor="run-note">Note</Label>
              <Input
                id="run-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Optional"
              />
            </div>
            <Button type="submit" disabled={saving}>
              Create draft run
            </Button>
          </form>
        </Card>
      ) : null}

      <Card>
        <CardHeader
          title="Payroll runs"
          description="Draft runs can be edited, then approved and paid."
        />
        {!canManage ? <Feedback error={error} success={success} /> : null}
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Period</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 text-right font-semibold">Staff</th>
                <th className="px-4 py-3 text-right font-semibold">Total net</th>
                <th className="px-4 py-3 font-semibold">Created</th>
                <th className="px-4 py-3 font-semibold" />
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No payroll runs yet.
                  </td>
                </tr>
              ) : (
                runs.map((run) => (
                  <tr
                    key={run.id}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {periodLabel(run.periodYear, run.periodMonth)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone[run.status]}>{run.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">{run.payslipCount}</td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatCurrency(run.totalNetPaisa)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(run.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link
                          href={`/dashboard/payroll/${run.id}`}
                          className="rounded-lg px-3 py-1.5 text-sm font-medium text-royal-700 hover:bg-royal-50"
                        >
                          View
                        </Link>
                        {run.status === 'draft' && canApprove ? (
                          <Button
                            size="sm"
                            onClick={() => void act(run, 'approve')}
                            disabled={saving}
                          >
                            Approve
                          </Button>
                        ) : null}
                        {run.status === 'approved' && canManage ? (
                          <Button size="sm" onClick={() => void act(run, 'paid')} disabled={saving}>
                            Mark paid
                          </Button>
                        ) : null}
                      </div>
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
