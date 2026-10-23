'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Undo2 } from 'lucide-react';
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type PaymentMethod } from '@jeb/shared/constants';
import { formatCurrency, formatDateTime } from '@jeb/shared/utils';
import type { FeePaymentRow, InvoiceDetail } from '@/lib/data/fees';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';
import { paymentStatusLabels, paymentTone } from '@/lib/fees-labels';

function toMajor(paisa: number): string {
  return (paisa / 100).toFixed(2);
}

export function InvoiceDetailClient({
  invoice,
  canManage,
}: {
  invoice: InvoiceDetail;
  canManage: boolean;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <PaymentsPanel invoice={invoice} canManage={canManage} />
      </div>
      <div>
        <InvoiceSettingsForm invoice={invoice} canManage={canManage} />
      </div>
    </div>
  );
}

function PaymentsPanel({ invoice, canManage }: { invoice: InvoiceDetail; canManage: boolean }) {
  const router = useRouter();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [reference, setReference] = useState('');
  const [paidAt, setPaidAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [refundingId, setRefundingId] = useState<string | null>(null);

  const canRecord = canManage && invoice.status !== 'cancelled' && invoice.balancePaisa > 0;

  async function record(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError('Enter a payment amount greater than zero.');
      return;
    }

    setSaving(true);
    const response = await fetch(`/api/v1/fees/invoices/${invoice.id}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amountPaisa: Math.round(value * 100),
        method,
        reference: reference.trim() || undefined,
        paidAt,
        notes: notes.trim() || undefined,
      }),
    });

    const body = await response.json().catch(() => null);
    setSaving(false);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not record the payment.');
      return;
    }

    const receipt = body?.data?.payments?.[0]?.receiptNo;
    setSuccess(receipt ? `Payment recorded · ${receipt}` : 'Payment recorded.');
    setAmount('');
    setReference('');
    setNotes('');
    router.refresh();
  }

  async function refund(payment: FeePaymentRow) {
    if (
      !window.confirm(
        `Refund payment ${payment.receiptNo} for ${formatCurrency(payment.amountPaisa)}?`
      )
    ) {
      return;
    }

    setError(null);
    setSuccess(null);
    setRefundingId(payment.id);

    const response = await fetch(`/api/v1/fees/payments/${payment.id}`, { method: 'PATCH' });
    setRefundingId(null);

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error?.message ?? 'Could not refund the payment.');
      return;
    }

    setSuccess('Payment refunded.');
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title="Payments"
        description={`${invoice.payments.length} payment record${invoice.payments.length === 1 ? '' : 's'} · balance ${formatCurrency(invoice.balancePaisa)}`}
      />

      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          {success}
        </div>
      ) : null}

      <div className="table-scroll overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <th className="py-2 pr-3 font-semibold">Receipt</th>
              <th className="py-2 pr-3 font-semibold">Date</th>
              <th className="py-2 pr-3 font-semibold">Method</th>
              <th className="py-2 pr-3 text-right font-semibold">Amount</th>
              <th className="py-2 pr-3 font-semibold">Status</th>
              <th className="py-2 font-semibold" />
            </tr>
          </thead>
          <tbody>
            {invoice.payments.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-slate-500">
                  No payments recorded yet.
                </td>
              </tr>
            ) : (
              invoice.payments.map((payment) => (
                <tr
                  key={payment.id}
                  className="border-b border-slate-100 transition-colors last:border-0 hover:bg-paper-50/80"
                >
                  <td className="py-2.5 pr-3">
                    <p className="font-medium text-slate-900">{payment.receiptNo}</p>
                    {payment.recordedByName ? (
                      <p className="text-xs text-slate-500">by {payment.recordedByName}</p>
                    ) : null}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{formatDateTime(payment.paidAt)}</td>
                  <td className="py-2.5 pr-3 text-slate-600">
                    {PAYMENT_METHOD_LABELS[payment.method]}
                    {payment.reference ? (
                      <p className="text-xs text-slate-500">{payment.reference}</p>
                    ) : null}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-medium text-slate-900">
                    {formatCurrency(payment.amountPaisa)}
                  </td>
                  <td className="py-2.5 pr-3">
                    <Badge tone={paymentTone(payment.status)}>
                      {paymentStatusLabels[payment.status as keyof typeof paymentStatusLabels] ??
                        payment.status}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-right">
                    {canManage && payment.status === 'verified' ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void refund(payment)}
                        disabled={refundingId === payment.id}
                      >
                        <Undo2 className="h-3.5 w-3.5" aria-hidden />
                        Refund
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {canRecord ? (
        <form onSubmit={record} className="mt-5 border-t border-slate-200 pt-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="payment-amount">Amount (PKR)</Label>
              <Input
                id="payment-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder={toMajor(invoice.balancePaisa)}
                required
              />
              <FieldError />
            </div>
            <div>
              <Label htmlFor="payment-method">Method</Label>
              <select
                id="payment-method"
                value={method}
                onChange={(event) => setMethod(event.target.value as PaymentMethod)}
                className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none"
              >
                {PAYMENT_METHODS.map((value) => (
                  <option key={value} value={value}>
                    {PAYMENT_METHOD_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="payment-date">Paid on</Label>
              <Input
                id="payment-date"
                type="date"
                value={paidAt}
                onChange={(event) => setPaidAt(event.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="payment-reference">Reference</Label>
              <Input
                id="payment-reference"
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="Transaction / cheque no. (optional)"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="payment-notes">Notes</Label>
              <Input
                id="payment-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? 'Recording…' : 'Record payment'}
            </Button>
          </div>
        </form>
      ) : null}
    </Card>
  );
}

function InvoiceSettingsForm({
  invoice,
  canManage,
}: {
  invoice: InvoiceDetail;
  canManage: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(invoice.title);
  const [amount, setAmount] = useState(toMajor(invoice.amountPaisa));
  const [discount, setDiscount] = useState(toMajor(invoice.discountPaisa));
  const [dueDate, setDueDate] = useState(invoice.dueDate);
  const [status, setStatus] = useState<'issued' | 'cancelled'>(
    invoice.status === 'cancelled' ? 'cancelled' : 'issued'
  );
  const [notes, setNotes] = useState(invoice.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hasPayments = invoice.payments.some((payment) => payment.status === 'verified');
  const statusLocked = invoice.status === 'paid' || invoice.status === 'cancelled';

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const amountNumber = Number(amount);
    const discountNumber = Number(discount || '0');

    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (discountNumber > amountNumber) {
      setError('Discount cannot exceed the amount.');
      return;
    }

    setSaving(true);
    const response = await fetch(`/api/v1/fees/invoices/${invoice.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: title.trim(),
        amountPaisa: Math.round(amountNumber * 100),
        discountPaisa: Math.round(discountNumber * 100),
        dueDate,
        status,
        notes: notes.trim() || undefined,
      }),
    });

    const body = await response.json().catch(() => null);
    setSaving(false);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not save the invoice.');
      return;
    }

    router.refresh();
  }

  return (
    <Card>
      <CardHeader title="Invoice settings" />
      <form onSubmit={save} className="space-y-3">
        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        ) : null}

        <div>
          <Label htmlFor="edit-invoice-title">Title</Label>
          <Input
            id="edit-invoice-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            disabled={!canManage}
            required
          />
        </div>

        <div>
          <Label htmlFor="edit-invoice-amount">Amount (PKR)</Label>
          <Input
            id="edit-invoice-amount"
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            disabled={!canManage || hasPayments}
            required
          />
          {hasPayments ? (
            <p className="mt-1 text-xs text-slate-500">
              Amount is locked because payments were recorded.
            </p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="edit-invoice-discount">Discount (PKR)</Label>
          <Input
            id="edit-invoice-discount"
            type="number"
            min="0"
            step="0.01"
            value={discount}
            onChange={(event) => setDiscount(event.target.value)}
            disabled={!canManage || hasPayments}
          />
        </div>

        <div>
          <Label htmlFor="edit-invoice-due">Due date</Label>
          <Input
            id="edit-invoice-due"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            disabled={!canManage}
            required
          />
        </div>

        <div>
          <Label htmlFor="edit-invoice-status">Status</Label>
          <select
            id="edit-invoice-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as 'issued' | 'cancelled')}
            disabled={!canManage || statusLocked}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
          >
            <option value="issued">Issued</option>
            <option value="cancelled">Cancelled</option>
          </select>
          {invoice.status === 'cancelled' ? (
            <p className="mt-1 text-xs text-slate-500">Cancelled invoices cannot be reopened.</p>
          ) : invoice.status === 'paid' ? (
            <p className="mt-1 text-xs text-slate-500">Paid invoices cannot be cancelled.</p>
          ) : null}
        </div>

        <div>
          <Label htmlFor="edit-invoice-notes">Notes</Label>
          <textarea
            id="edit-invoice-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            disabled={!canManage}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
            placeholder="Optional"
          />
        </div>

        {canManage ? (
          <Button type="submit" disabled={saving} className="w-full">
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        ) : null}
      </form>
    </Card>
  );
}
