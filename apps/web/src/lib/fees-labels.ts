import type { BadgeTone } from '@/components/ui/card';
import type { InvoiceStatus, PaymentStatus } from '@jeb/shared/constants';

export const invoiceStatusLabels: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  issued: 'Issued',
  paid: 'Paid',
  overdue: 'Overdue',
  cancelled: 'Cancelled',
};

export function invoiceTone(invoice: { status: InvoiceStatus; isOverdue: boolean }): BadgeTone {
  if (invoice.status === 'paid') return 'green';
  if (invoice.status === 'cancelled') return 'slate';
  if (invoice.isOverdue) return 'red';
  if (invoice.status === 'draft') return 'amber';
  return 'royal';
}

export function invoiceStatusLabel(invoice: { status: InvoiceStatus; isOverdue: boolean }): string {
  return invoice.isOverdue && invoice.status === 'issued'
    ? 'Overdue'
    : invoiceStatusLabels[invoice.status];
}

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  pending: 'Pending',
  verified: 'Verified',
  rejected: 'Rejected',
  refunded: 'Refunded',
};

export function paymentTone(status: string): BadgeTone {
  if (status === 'verified') return 'green';
  if (status === 'pending') return 'amber';
  if (status === 'refunded') return 'slate';
  return 'red';
}
