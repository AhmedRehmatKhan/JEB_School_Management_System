'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { INVOICE_STATUS } from '@jeb/shared/constants';
import { formatCurrency, formatDate } from '@jeb/shared/utils';
import type { ClassOption } from '@/lib/data/reference';
import type { InvoiceListResult } from '@/lib/data/fees';
import { Badge, Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { invoiceStatusLabel, invoiceTone } from '@/lib/fees-labels';

interface Filters {
  search: string;
  status: string;
  classId: string;
  overdue: boolean;
}

export function FeesManager({
  initialData,
  classes,
  filters,
}: {
  initialData: InvoiceListResult;
  classes: ClassOption[];
  filters: Filters;
}) {
  const router = useRouter();
  const [search, setSearch] = useState(filters.search);
  const [status, setStatus] = useState(filters.status);
  const [classId, setClassId] = useState(filters.classId);
  const [overdue, setOverdue] = useState(filters.overdue);

  function navigate(overrides: Partial<Filters & { page: string }>) {
    const next = { search, status, classId, overdue, page: '1', ...overrides };
    const query = new URLSearchParams();
    if (next.search) query.set('search', next.search);
    if (next.status) query.set('status', next.status);
    if (next.classId) query.set('classId', next.classId);
    if (next.overdue) query.set('overdue', '1');
    if (next.page && next.page !== '1') query.set('page', next.page);
    const qs = query.toString();
    router.push(`/dashboard/fees${qs ? `?${qs}` : ''}`);
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              navigate({ search: search.trim() });
            }}
            className="flex flex-1 items-end gap-2"
            role="search"
          >
            <div className="w-full sm:max-w-xs">
              <Label htmlFor="fee-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  id="fee-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Student name, code, invoice no."
                  className="pl-9"
                />
              </div>
            </div>
            <Button type="submit" variant="secondary">
              Search
            </Button>
          </form>

          <div className="w-full sm:w-40">
            <Label htmlFor="fee-status">Status</Label>
            <select
              id="fee-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                navigate({ status: event.target.value });
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
            >
              <option value="">All</option>
              {INVOICE_STATUS.map((value) => (
                <option key={value} value={value}>
                  {value.charAt(0).toUpperCase() + value.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-36">
            <Label htmlFor="fee-class">Class</Label>
            <select
              id="fee-class"
              value={classId}
              onChange={(event) => {
                setClassId(event.target.value);
                navigate({ classId: event.target.value });
              }}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
            >
              <option value="">All</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 pb-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={overdue}
              onChange={(event) => {
                setOverdue(event.target.checked);
                navigate({ overdue: event.target.checked });
              }}
              className="h-4 w-4 rounded border-slate-300 text-royal-600 focus:ring-bright-600"
            />
            Overdue only
          </label>
        </div>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="divide-y divide-slate-100 sm:hidden">
          {initialData.rows.length === 0 ? (
            <p className="px-4 py-10 text-sm text-slate-500">No invoices found.</p>
          ) : (
            initialData.rows.map((row) => (
              <Link
                key={row.id}
                href={`/dashboard/fees/${row.id}`}
                className="block px-4 py-4 transition-colors hover:bg-paper-50/80"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-royal-700">{row.invoiceNo}</p>
                    <p className="truncate text-xs text-slate-500">{row.title}</p>
                  </div>
                  <Badge tone={invoiceTone(row)}>{invoiceStatusLabel(row)}</Badge>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                  <div className="col-span-2">
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                      Student
                    </dt>
                    <dd className="mt-0.5 text-slate-700">
                      {row.studentName}
                      <span className="text-slate-500">
                        {' · '}
                        {row.studentCode}
                        {row.className
                          ? ` · ${row.className}${row.sectionName ? ` — ${row.sectionName}` : ''}`
                          : ''}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-slate-400">Due</dt>
                    <dd className="mt-0.5 text-slate-700">{formatDate(row.dueDate)}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[10px] uppercase tracking-[0.14em] text-slate-400">
                      Balance
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold text-slate-900">
                      {formatCurrency(row.balancePaisa)}
                    </dd>
                  </div>
                </dl>
              </Link>
            ))
          )}
        </div>
        <div className="table-scroll hidden overflow-x-auto sm:block">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-y border-slate-200/80 bg-paper-100/70 text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-3 font-semibold">Invoice</th>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Due</th>
                <th className="px-4 py-3 text-right font-semibold">Net</th>
                <th className="px-4 py-3 text-right font-semibold">Paid</th>
                <th className="px-4 py-3 text-right font-semibold">Balance</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {initialData.rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No invoices found.
                  </td>
                </tr>
              ) : (
                initialData.rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/fees/${row.id}`}
                        className="font-medium text-royal-700 hover:underline"
                      >
                        {row.invoiceNo}
                      </Link>
                      <p className="max-w-48 truncate text-xs text-slate-500">{row.title}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/students/${row.studentId}`}
                        className="text-slate-900 hover:underline"
                      >
                        {row.studentName}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {row.studentCode}
                        {row.className
                          ? ` · ${row.className}${row.sectionName ? ` — ${row.sectionName}` : ''}`
                          : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(row.dueDate)}</td>
                    <td className="px-4 py-3 text-right text-slate-900">
                      {formatCurrency(row.netPaisa)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-600">
                      {formatCurrency(row.paidPaisa)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatCurrency(row.balancePaisa)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={invoiceTone(row)}>{invoiceStatusLabel(row)}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            {initialData.total} invoice{initialData.total === 1 ? '' : 's'} · page{' '}
            {initialData.page} of {initialData.totalPages}
          </span>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button
              variant="secondary"
              size="sm"
              disabled={initialData.page <= 1}
              onClick={() => navigate({ page: String(initialData.page - 1) })}
              className="w-full sm:w-auto"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={initialData.page >= initialData.totalPages}
              onClick={() => navigate({ page: String(initialData.page + 1) })}
              className="w-full sm:w-auto"
            >
              Next
              <ChevronRight className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
