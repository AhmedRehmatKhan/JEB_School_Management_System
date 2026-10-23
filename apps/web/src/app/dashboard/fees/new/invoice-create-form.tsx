'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';

interface StudentOption {
  id: string;
  fullName: string;
  studentCode: string;
}

export function InvoiceCreateForm({
  defaultStudent,
  academicYearId,
  yearName,
}: {
  defaultStudent: StudentOption | null;
  academicYearId: string | null;
  yearName: string | null;
}) {
  const router = useRouter();
  const [student, setStudent] = useState<StudentOption | null>(defaultStudent);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<StudentOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [discount, setDiscount] = useState('0');
  const [dueDate, setDueDate] = useState(() => {
    const date = new Date();
    date.setDate(date.getDate() + 14);
    return date.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const amountNumber = Number(amount);
  const discountNumber = Number(discount || '0');
  const discountTooBig =
    Number.isFinite(amountNumber) &&
    Number.isFinite(discountNumber) &&
    discountNumber > amountNumber;

  async function findStudents() {
    const term = query.trim();
    if (term.length < 2) {
      setSearchError('Enter at least two characters to search.');
      return;
    }
    setSearching(true);
    setSearchError(null);

    const response = await fetch(
      `/api/v1/students?search=${encodeURIComponent(term)}&status=active&limit=8`
    );
    setSearching(false);

    if (!response.ok) {
      setSearchError('Could not search students.');
      return;
    }

    const body = await response.json().catch(() => null);
    const rows = (body?.data?.rows ?? []) as Array<{
      id: string;
      fullName: string;
      studentCode: string;
    }>;
    setResults(
      rows.map((row) => ({ id: row.id, fullName: row.fullName, studentCode: row.studentCode }))
    );
    if (rows.length === 0) setSearchError('No matching students.');
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!student) {
      setError('Select a student for this invoice.');
      return;
    }
    if (!title.trim()) {
      setError('Enter an invoice title.');
      return;
    }
    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (discountTooBig) {
      setError('Discount cannot exceed the amount.');
      return;
    }

    setSaving(true);
    const response = await fetch('/api/v1/fees/invoices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: student.id,
        academicYearId: academicYearId ?? '',
        title: title.trim(),
        amountPaisa: Math.round(amountNumber * 100),
        discountPaisa: Math.round(discountNumber * 100),
        dueDate,
        notes: notes.trim() || undefined,
      }),
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not create the invoice.');
      setSaving(false);
      return;
    }

    router.push(`/dashboard/fees/${body.data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <Card>
        <CardHeader title="Student" description="Search by name or student code." />

        {student ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-royal-200 bg-royal-50 px-4 py-3">
            <div>
              <p className="font-medium text-royal-800">{student.fullName}</p>
              <p className="text-xs text-royal-600">{student.studentCode}</p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setStudent(null);
                setResults([]);
                setQuery('');
              }}
            >
              <X className="h-4 w-4" aria-hidden />
              Change
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-full sm:max-w-sm">
                <Label htmlFor="invoice-student-search">Find student</Label>
                <Input
                  id="invoice-student-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Name or student code"
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      void findStudents();
                    }
                  }}
                />
              </div>
              <Button variant="secondary" onClick={() => void findStudents()} disabled={searching}>
                <Search className="h-4 w-4" aria-hidden />
                {searching ? 'Searching…' : 'Search'}
              </Button>
            </div>

            {searchError ? <FieldError>{searchError}</FieldError> : null}

            {results.length > 0 ? (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {results.map((option) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setStudent(option);
                        setResults([]);
                        setSearchError(null);
                      }}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-slate-50"
                    >
                      <span className="font-medium text-slate-900">{option.fullName}</span>
                      <span className="text-xs text-slate-500">{option.studentCode}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </Card>

      <Card>
        <CardHeader
          title="Invoice details"
          description={yearName ? `Academic year ${yearName}` : undefined}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="invoice-title">Title</Label>
            <Input
              id="invoice-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. October tuition fee"
              required
            />
          </div>

          <div>
            <Label htmlFor="invoice-amount">Amount (PKR)</Label>
            <Input
              id="invoice-amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.00"
              required
            />
          </div>

          <div>
            <Label htmlFor="invoice-discount">Discount (PKR)</Label>
            <Input
              id="invoice-discount"
              type="number"
              min="0"
              step="0.01"
              value={discount}
              onChange={(event) => setDiscount(event.target.value)}
            />
            {discountTooBig ? <FieldError>Discount cannot exceed the amount.</FieldError> : null}
          </div>

          <div>
            <Label htmlFor="invoice-due-date">Due date</Label>
            <Input
              id="invoice-due-date"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              required
            />
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="invoice-notes">Notes</Label>
            <textarea
              id="invoice-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
              placeholder="Optional"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <Link href="/dashboard/fees">
            <Button variant="secondary">Cancel</Button>
          </Link>
          <Button type="submit" disabled={saving}>
            {saving ? 'Creating…' : 'Create invoice'}
          </Button>
        </div>
      </Card>
    </form>
  );
}
