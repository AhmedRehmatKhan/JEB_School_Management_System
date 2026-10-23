'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Pencil, Plus, X } from 'lucide-react';
import { formatCurrency } from '@jeb/shared/utils';
import type { ClassOption } from '@/lib/data/reference';
import type { FeeStructureRow } from '@/lib/data/fees';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';

function toMajor(paisa: number): string {
  return (paisa / 100).toFixed(2);
}

export function StructuresManager({
  structures,
  classes,
  yearId,
  yearName,
  canManage,
}: {
  structures: FeeStructureRow[];
  classes: ClassOption[];
  yearId: string | null;
  yearName: string | null;
  canManage: boolean;
}) {
  const router = useRouter();
  const [classId, setClassId] = useState('');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editActive, setEditActive] = useState(true);

  const withAmount = structures.filter((row) => row.amountPaisa > 0);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!yearId) {
      setError('No current academic year is available.');
      return;
    }
    if (!classId) {
      setError('Select a class.');
      return;
    }
    const value = Number(amount);
    if (!name.trim()) {
      setError('Enter a fee name.');
      return;
    }
    if (!Number.isFinite(value) || value < 0) {
      setError('Enter a valid amount.');
      return;
    }

    setSaving(true);
    const response = await fetch('/api/v1/fees/structures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        academicYearId: yearId,
        classId,
        name: name.trim(),
        amountPaisa: Math.round(value * 100),
      }),
    });
    const body = await response.json().catch(() => null);
    setSaving(false);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not create the fee.');
      return;
    }

    setSuccess(`Added ${name.trim()}.`);
    setName('');
    setAmount('');
    router.refresh();
  }

  function startEdit(row: FeeStructureRow) {
    setEditingId(row.id);
    setEditName(row.name);
    setEditAmount(toMajor(row.amountPaisa));
    setEditActive(row.isActive);
    setError(null);
    setSuccess(null);
  }

  async function saveEdit(row: FeeStructureRow) {
    setError(null);
    setSuccess(null);

    const value = Number(editAmount);
    if (!editName.trim()) {
      setError('Enter a fee name.');
      return;
    }
    if (!Number.isFinite(value) || value < 0) {
      setError('Enter a valid amount.');
      return;
    }

    setSaving(true);
    const response = await fetch(`/api/v1/fees/structures/${row.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: editName.trim(),
        amountPaisa: Math.round(value * 100),
        isActive: editActive,
      }),
    });
    const body = await response.json().catch(() => null);
    setSaving(false);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not update the fee.');
      return;
    }

    setSuccess(`Updated ${editName.trim()}.`);
    setEditingId(null);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="flex items-center gap-2 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          {success}
        </div>
      ) : null}

      {canManage ? (
        <Card>
          <CardHeader
            title="Add a fee head"
            description={yearName ? `Applies to ${yearName}.` : undefined}
          />
          <form onSubmit={create} className="flex flex-wrap items-end gap-3">
            <div className="w-full sm:w-40">
              <Label htmlFor="structure-class">Class</Label>
              <select
                id="structure-class"
                value={classId}
                onChange={(event) => setClassId(event.target.value)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
              >
                <option value="">Select class</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="w-full sm:w-56">
              <Label htmlFor="structure-name">Fee name</Label>
              <Input
                id="structure-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Monthly tuition"
                required
              />
            </div>
            <div className="w-full sm:w-40">
              <Label htmlFor="structure-amount">Amount (PKR)</Label>
              <Input
                id="structure-amount"
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="0.00"
                required
              />
            </div>
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" aria-hidden />
              {saving ? 'Adding…' : 'Add fee'}
            </Button>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden p-0">
        <div className="table-scroll overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Class</th>
                <th className="px-4 py-3 font-semibold">Fee</th>
                <th className="px-4 py-3 text-right font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Active</th>
                {canManage ? <th className="px-4 py-3 font-semibold" /> : null}
              </tr>
            </thead>
            <tbody>
              {structures.length === 0 ? (
                <tr>
                  <td colSpan={canManage ? 5 : 4} className="px-4 py-10 text-center text-slate-500">
                    No fee heads configured for this year yet.
                  </td>
                </tr>
              ) : (
                structures.map((row) => {
                  const editing = editingId === row.id;
                  return (
                    <tr
                      key={row.id}
                      className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                    >
                      <td className="px-4 py-3 text-slate-900">{row.className}</td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <Input
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            aria-label={`Fee name for ${row.className}`}
                          />
                        ) : (
                          <span className="font-medium text-slate-900">{row.name}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {editing ? (
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={editAmount}
                            onChange={(event) => setEditAmount(event.target.value)}
                            className="text-right"
                            aria-label={`Amount for ${row.name}`}
                          />
                        ) : (
                          <span className="text-slate-900">{formatCurrency(row.amountPaisa)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {editing ? (
                          <label className="flex items-center gap-2 text-sm text-slate-600">
                            <input
                              type="checkbox"
                              checked={editActive}
                              onChange={(event) => setEditActive(event.target.checked)}
                              className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-bright-600"
                            />
                            Active
                          </label>
                        ) : (
                          <Badge tone={row.isActive ? 'green' : 'slate'}>
                            {row.isActive ? 'active' : 'inactive'}
                          </Badge>
                        )}
                      </td>
                      {canManage ? (
                        <td className="px-4 py-3 text-right">
                          {editing ? (
                            <div className="flex justify-end gap-1">
                              <Button
                                size="sm"
                                onClick={() => void saveEdit(row)}
                                disabled={saving}
                              >
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setEditingId(null)}
                              >
                                <X className="h-3.5 w-3.5" aria-hidden />
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <Button size="sm" variant="ghost" onClick={() => startEdit(row)}>
                              <Pencil className="h-3.5 w-3.5" aria-hidden />
                              Edit
                            </Button>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {withAmount.length > 0 ? (
          <p className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
            {withAmount.length} active fee head{withAmount.length === 1 ? '' : 's'} configured.
            Invoices are created manually or from a student record.
          </p>
        ) : null}
      </Card>
    </div>
  );
}
