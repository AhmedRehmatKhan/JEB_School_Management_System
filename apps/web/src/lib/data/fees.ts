import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import { PAGINATION_DEFAULT_LIMIT } from '@jeb/shared/constants';
import type { InvoiceStatus, PaymentMethod, UserRole } from '@jeb/shared/constants';
import type {
  FeeStructureCreateInput,
  FeeStructureUpdateInput,
  InvoiceCreateInput,
  InvoiceUpdateInput,
  PaymentRecordInput,
} from '@jeb/shared/schemas';
import { getCurrentAcademicYear, getCallerScope, listStudentIdsForCampus } from './reference';

export interface FeesViewer {
  userId: string;
  roles: UserRole[];
}

export interface InvoiceListRow {
  id: string;
  invoiceNo: string;
  title: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  className: string | null;
  sectionName: string | null;
  amountPaisa: number;
  discountPaisa: number;
  netPaisa: number;
  paidPaisa: number;
  balancePaisa: number;
  dueDate: string;
  status: InvoiceStatus;
  isOverdue: boolean;
  createdAt: string;
}

export interface InvoiceListResult {
  rows: InvoiceListRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface FeePaymentRow {
  id: string;
  receiptNo: string;
  amountPaisa: number;
  method: PaymentMethod;
  reference: string | null;
  paidAt: string;
  status: string;
  notes: string | null;
  recordedByName: string | null;
}

export interface InvoiceDetail extends InvoiceListRow {
  notes: string | null;
  academicYearId: string;
  payments: FeePaymentRow[];
}

export interface FeesSummary {
  collectedThisMonthPaisa: number;
  collectedTodayPaisa: number;
  outstandingPaisa: number;
  outstandingCount: number;
  overduePaisa: number;
  overdueCount: number;
}

export interface FeeStructureRow {
  id: string;
  academicYearId: string;
  academicYearName: string;
  classId: string;
  className: string;
  name: string;
  amountPaisa: number;
  isActive: boolean;
  createdAt: string;
}

export interface StudentFeeSummary {
  totalNetPaisa: number;
  totalPaidPaisa: number;
  totalBalancePaisa: number;
  invoices: InvoiceListRow[];
}

function normalize(value: string | undefined | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

async function getFeesContext(viewer: FeesViewer): Promise<{
  schoolId: string;
  campusId: string | null;
  academicYearId: string | null;
  academicYearName: string | null;
}> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  return {
    schoolId,
    campusId,
    academicYearId: year?.id ?? null,
    academicYearName: year?.name ?? null,
  };
}

interface StudentInfo {
  fullName: string;
  studentCode: string;
  className: string | null;
  sectionName: string | null;
}

async function loadStudentInfo(
  studentIds: string[],
  academicYearId: string | null
): Promise<Map<string, StudentInfo>> {
  const map = new Map<string, StudentInfo>();
  if (studentIds.length === 0) return map;

  const admin = createAdminClient();
  const { data: students, error } = await admin
    .from('students')
    .select('id, full_name, student_code')
    .in('id', studentIds);

  if (error) throw new Error(`Failed to load students: ${error.message}`);

  for (const student of students ?? []) {
    map.set(student.id, {
      fullName: student.full_name,
      studentCode: student.student_code,
      className: null,
      sectionName: null,
    });
  }

  if (academicYearId) {
    const { data: enrollments } = await admin
      .from('student_enrollments')
      .select('student_id, classes(name), sections(name)')
      .in('student_id', studentIds)
      .eq('academic_year_id', academicYearId)
      .eq('status', 'active');

    for (const row of enrollments ?? []) {
      const info = map.get(row.student_id);
      if (!info || info.className) continue;
      const cls = row.classes as unknown as { name: string } | null;
      const section = row.sections as unknown as { name: string } | null;
      info.className = cls?.name ?? null;
      info.sectionName = section?.name ?? null;
    }
  }

  return map;
}

interface InvoiceBalanceRow {
  id: string;
  student_id: string;
  academic_year_id: string;
  invoice_no: string;
  title: string;
  amount_paisa: number;
  discount_paisa: number;
  net_paisa: number;
  paid_paisa: number;
  balance_paisa: number;
  due_date: string;
  status: InvoiceStatus;
  notes: string | null;
  created_at: string;
  is_overdue: boolean;
}

function toInvoiceRow(row: InvoiceBalanceRow, info: StudentInfo | undefined): InvoiceListRow {
  return {
    id: row.id,
    invoiceNo: row.invoice_no,
    title: row.title,
    studentId: row.student_id,
    studentName: info?.fullName ?? '—',
    studentCode: info?.studentCode ?? '—',
    className: info?.className ?? null,
    sectionName: info?.sectionName ?? null,
    amountPaisa: Number(row.amount_paisa),
    discountPaisa: Number(row.discount_paisa),
    netPaisa: Number(row.net_paisa),
    paidPaisa: Number(row.paid_paisa),
    balancePaisa: Number(row.balance_paisa),
    dueDate: row.due_date,
    status: row.status,
    isOverdue: row.is_overdue,
    createdAt: row.created_at,
  };
}

export async function listInvoices(options: {
  viewer: FeesViewer;
  page?: number;
  limit?: number;
  search?: string;
  status?: InvoiceStatus;
  classId?: string;
  studentId?: string;
  overdueOnly?: boolean;
}): Promise<InvoiceListResult> {
  const admin = createAdminClient();
  const { schoolId, campusId, academicYearId } = await getFeesContext(options.viewer);
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? PAGINATION_DEFAULT_LIMIT));
  const from = (page - 1) * limit;

  let studentIds: string[] | null = null;

  if (campusId) {
    studentIds = await listStudentIdsForCampus(schoolId, campusId);
    if (studentIds.length === 0) {
      return { rows: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  if (options.classId && academicYearId) {
    const { data } = await admin
      .from('student_enrollments')
      .select('student_id')
      .eq('academic_year_id', academicYearId)
      .eq('class_id', options.classId)
      .eq('status', 'active');
    const enrolledIds = [...new Set((data ?? []).map((row) => row.student_id))];
    studentIds = studentIds ? studentIds.filter((id) => enrolledIds.includes(id)) : enrolledIds;
    if (studentIds.length === 0) {
      return { rows: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  if (options.search) {
    const term = `%${options.search.replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
    const { data } = await admin
      .from('students')
      .select('id')
      .eq('school_id', schoolId)
      .or(`full_name.ilike.${term},student_code.ilike.${term}`);
    const searchedIds = (data ?? []).map((row) => row.id);
    studentIds = studentIds ? studentIds.filter((id) => searchedIds.includes(id)) : searchedIds;
    if (studentIds.length === 0) {
      return { rows: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  let query = admin
    .from('invoice_balances')
    .select('*', { count: 'exact' })
    .eq('school_id', schoolId)
    .order('created_at', { ascending: false })
    .range(from, from + limit - 1);

  if (options.studentId) query = query.eq('student_id', options.studentId);
  if (options.status) query = query.eq('status', options.status);
  if (options.overdueOnly) query = query.eq('is_overdue', true);
  if (studentIds) query = query.in('student_id', studentIds);

  const { data, count, error } = await query;
  if (error) throw new Error(`Failed to list invoices: ${error.message}`);

  const rows = (data ?? []) as InvoiceBalanceRow[];
  const infoMap = await loadStudentInfo(
    [...new Set(rows.map((row) => row.student_id))],
    academicYearId
  );

  const total = count ?? 0;
  return {
    rows: rows.map((row) => toInvoiceRow(row, infoMap.get(row.student_id))),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getStudentFees(studentId: string): Promise<StudentFeeSummary> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('invoice_balances')
    .select('*')
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Failed to load student fees: ${error.message}`);

  const rows = (data ?? []) as InvoiceBalanceRow[];
  const invoices = rows.map((row) => toInvoiceRow(row, undefined));

  const totalNetPaisa = rows.reduce((sum, row) => sum + Number(row.net_paisa), 0);
  const totalPaidPaisa = rows.reduce((sum, row) => sum + Number(row.paid_paisa), 0);
  const totalBalancePaisa = rows.reduce((sum, row) => sum + Number(row.balance_paisa), 0);

  return { totalNetPaisa, totalPaidPaisa, totalBalancePaisa, invoices };
}

export async function getInvoiceOrThrow(invoiceId: string): Promise<InvoiceDetail> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('invoice_balances')
    .select('*')
    .eq('id', invoiceId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load invoice: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Invoice not found.');

  const row = data as InvoiceBalanceRow;
  const infoMap = await loadStudentInfo([row.student_id], row.academic_year_id);

  const { data: payments, error: paymentsError } = await admin
    .from('fee_payments')
    .select(
      'id, receipt_no, amount_paisa, method, reference, paid_at, status, notes, recorded_by, profiles(full_name)'
    )
    .eq('invoice_id', invoiceId)
    .order('paid_at', { ascending: false });

  if (paymentsError) throw new Error(`Failed to load payments: ${paymentsError.message}`);

  return {
    ...toInvoiceRow(row, infoMap.get(row.student_id)),
    notes: row.notes,
    academicYearId: row.academic_year_id,
    payments: (payments ?? []).map((payment) => {
      const profile = payment.profiles as unknown as { full_name: string } | null;
      return {
        id: payment.id,
        receiptNo: payment.receipt_no,
        amountPaisa: Number(payment.amount_paisa),
        method: payment.method as PaymentMethod,
        reference: payment.reference,
        paidAt: payment.paid_at,
        status: payment.status,
        notes: payment.notes,
        recordedByName: profile?.full_name ?? null,
      };
    }),
  };
}

export async function getInvoiceForViewer(
  invoiceId: string,
  viewer: FeesViewer
): Promise<InvoiceDetail> {
  const invoice = await getInvoiceOrThrow(invoiceId);
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const admin = createAdminClient();

  const { data: student } = await admin
    .from('students')
    .select('school_id, campus_id')
    .eq('id', invoice.studentId)
    .maybeSingle();

  if (!student || student.school_id !== schoolId || (campusId && student.campus_id !== campusId)) {
    throw new ApiError(404, 'not_found', 'Invoice not found.');
  }

  return invoice;
}

export async function getFeesSummary(viewer: FeesViewer): Promise<FeesSummary> {
  const admin = createAdminClient();
  const { schoolId, campusId } = await getFeesContext(viewer);

  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const todayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();

  const campusStudentIds = campusId ? await listStudentIdsForCampus(schoolId, campusId) : null;
  if (campusStudentIds && campusStudentIds.length === 0) {
    return {
      collectedThisMonthPaisa: 0,
      collectedTodayPaisa: 0,
      outstandingPaisa: 0,
      outstandingCount: 0,
      overduePaisa: 0,
      overdueCount: 0,
    };
  }

  let balanceQuery = admin
    .from('invoice_balances')
    .select('balance_paisa, status, is_overdue')
    .eq('school_id', schoolId)
    .neq('status', 'cancelled');
  let paymentQuery = admin
    .from('fee_payments')
    .select('amount_paisa, paid_at')
    .eq('school_id', schoolId)
    .eq('status', 'verified')
    .gte('paid_at', monthStart);
  if (campusStudentIds) {
    balanceQuery = balanceQuery.in('student_id', campusStudentIds);
    paymentQuery = paymentQuery.in('student_id', campusStudentIds);
  }

  const [{ data: balances, error }, { data: payments, error: paymentsError }] = await Promise.all([
    balanceQuery,
    paymentQuery,
  ]);

  if (error) throw new Error(`Failed to load fee balances: ${error.message}`);
  if (paymentsError) throw new Error(`Failed to load payments: ${paymentsError.message}`);

  let outstandingPaisa = 0;
  let outstandingCount = 0;
  let overduePaisa = 0;
  let overdueCount = 0;

  for (const row of balances ?? []) {
    const balance = Number(row.balance_paisa);
    if (row.status === 'issued' && balance > 0) {
      outstandingPaisa += balance;
      outstandingCount += 1;
      if (row.is_overdue) {
        overduePaisa += balance;
        overdueCount += 1;
      }
    }
  }

  let collectedThisMonthPaisa = 0;
  let collectedTodayPaisa = 0;
  for (const payment of payments ?? []) {
    const amount = Number(payment.amount_paisa);
    collectedThisMonthPaisa += amount;
    if (payment.paid_at >= todayStart) collectedTodayPaisa += amount;
  }

  return {
    collectedThisMonthPaisa,
    collectedTodayPaisa,
    outstandingPaisa,
    outstandingCount,
    overduePaisa,
    overdueCount,
  };
}

async function generateNumber(
  table: 'student_invoices' | 'fee_payments',
  column: 'invoice_no' | 'receipt_no',
  prefix: string
): Promise<string> {
  const admin = createAdminClient();
  const { data } = await admin
    .from(table)
    .select(column)
    .like(column, `${prefix}%`)
    .order(column, { ascending: false })
    .limit(1)
    .maybeSingle();

  const lastNumber = data
    ? Number.parseInt(String((data as Record<string, string>)[column]).slice(prefix.length), 10)
    : 0;
  const next = Number.isFinite(lastNumber) ? lastNumber + 1 : 1;
  return `${prefix}${String(next).padStart(6, '0')}`;
}

export async function createInvoice(
  input: InvoiceCreateInput,
  viewer: FeesViewer
): Promise<InvoiceDetail> {
  const admin = createAdminClient();
  const { schoolId, campusId, academicYearId, academicYearName } = await getFeesContext(viewer);

  const yearId = normalize(input.academicYearId) ?? academicYearId;

  if (!yearId) {
    throw new ApiError(422, 'no_academic_year', 'No academic year is available.');
  }

  const { data: student } = await admin
    .from('students')
    .select('id, school_id, campus_id')
    .eq('id', input.studentId)
    .maybeSingle();

  if (!student || student.school_id !== schoolId || (campusId && student.campus_id !== campusId)) {
    throw new ApiError(404, 'not_found', 'Student not found.');
  }
  const prefix = `INV-${(academicYearName ?? String(new Date().getFullYear())).slice(0, 4)}-`;

  let invoiceId: string | null = null;
  let lastError: { code?: string; message: string } | null = null;

  for (let attempt = 0; attempt < 3 && !invoiceId; attempt += 1) {
    const invoiceNo = await generateNumber('student_invoices', 'invoice_no', prefix);
    const { data, error } = await admin
      .from('student_invoices')
      .insert({
        school_id: schoolId,
        student_id: input.studentId,
        academic_year_id: yearId,
        invoice_no: invoiceNo,
        title: input.title.trim(),
        amount_paisa: input.amountPaisa,
        discount_paisa: input.discountPaisa ?? 0,
        due_date: input.dueDate,
        status: 'issued',
        notes: normalize(input.notes),
        created_by: viewer.userId,
      })
      .select('id')
      .single();

    if (!error) {
      invoiceId = data.id;
      break;
    }

    lastError = error;
    if (error.code !== '23505') break;
  }

  if (!invoiceId) {
    throw new ApiError(500, 'create_failed', lastError?.message ?? 'Could not create the invoice.');
  }

  return getInvoiceOrThrow(invoiceId);
}

export async function updateInvoice(
  invoiceId: string,
  input: InvoiceUpdateInput,
  viewer: FeesViewer
): Promise<InvoiceDetail> {
  const admin = createAdminClient();
  const { schoolId, campusId } = await getFeesContext(viewer);
  const invoice = await getInvoiceOrThrow(invoiceId);

  if (invoice.studentId) {
    const { data: student } = await admin
      .from('students')
      .select('school_id, campus_id')
      .eq('id', invoice.studentId)
      .maybeSingle();
    if (
      !student ||
      student.school_id !== schoolId ||
      (campusId && student.campus_id !== campusId)
    ) {
      throw new ApiError(404, 'not_found', 'Invoice not found.');
    }
  }

  if (invoice.status === 'cancelled' && input.status === 'issued') {
    throw new ApiError(422, 'invalid_status', 'A cancelled invoice cannot be reopened.');
  }

  const hasPayments = invoice.payments.some((payment) => payment.status === 'verified');
  const amountChanged =
    input.amountPaisa !== invoice.amountPaisa ||
    (input.discountPaisa ?? 0) !== invoice.discountPaisa;

  if (hasPayments && amountChanged) {
    throw new ApiError(
      422,
      'payments_exist',
      'Amount and discount cannot be changed after payments were recorded.'
    );
  }

  const { error } = await admin
    .from('student_invoices')
    .update({
      title: input.title.trim(),
      amount_paisa: input.amountPaisa,
      discount_paisa: input.discountPaisa ?? 0,
      due_date: input.dueDate,
      status: input.status,
      notes: normalize(input.notes),
    })
    .eq('id', invoiceId);

  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the invoice: ${error.message}`);
  }

  return getInvoiceOrThrow(invoiceId);
}

export async function recordPayment(
  invoiceId: string,
  input: PaymentRecordInput,
  viewer: FeesViewer
): Promise<InvoiceDetail> {
  const admin = createAdminClient();
  const { schoolId, campusId, academicYearName } = await getFeesContext(viewer);
  const invoice = await getInvoiceOrThrow(invoiceId);

  if (invoice.status === 'cancelled') {
    throw new ApiError(
      422,
      'invoice_cancelled',
      'Payments cannot be recorded on a cancelled invoice.'
    );
  }

  const { data: student } = await admin
    .from('students')
    .select('school_id, campus_id')
    .eq('id', invoice.studentId)
    .maybeSingle();

  if (!student || student.school_id !== schoolId || (campusId && student.campus_id !== campusId)) {
    throw new ApiError(404, 'not_found', 'Invoice not found.');
  }

  if (invoice.balancePaisa <= 0) {
    throw new ApiError(422, 'already_settled', 'This invoice is already fully paid.');
  }

  if (input.amountPaisa > invoice.balancePaisa) {
    throw new ApiError(
      422,
      'amount_exceeds_balance',
      'The payment exceeds the outstanding balance of this invoice.'
    );
  }

  const prefix = `RCPT-${(academicYearName ?? String(new Date().getFullYear())).slice(0, 4)}-`;

  let paymentId: string | null = null;
  let lastError: { code?: string; message: string } | null = null;

  for (let attempt = 0; attempt < 3 && !paymentId; attempt += 1) {
    const receiptNo = await generateNumber('fee_payments', 'receipt_no', prefix);
    const { data, error } = await admin
      .from('fee_payments')
      .insert({
        school_id: schoolId,
        invoice_id: invoiceId,
        student_id: invoice.studentId,
        receipt_no: receiptNo,
        amount_paisa: input.amountPaisa,
        method: input.method,
        reference: normalize(input.reference),
        paid_at: input.paidAt
          ? new Date(`${input.paidAt}T12:00:00+05:00`).toISOString()
          : new Date().toISOString(),
        status: 'verified',
        recorded_by: viewer.userId,
        notes: normalize(input.notes),
      })
      .select('id')
      .single();

    if (!error) {
      paymentId = data.id;
      break;
    }

    lastError = error;
    if (error.code !== '23505') break;
  }

  if (!paymentId) {
    throw new ApiError(
      500,
      'payment_failed',
      lastError?.message ?? 'Could not record the payment.'
    );
  }

  return getInvoiceOrThrow(invoiceId);
}

export async function refundPayment(
  paymentId: string,
  viewer: FeesViewer
): Promise<{ invoiceId: string }> {
  const admin = createAdminClient();
  const { schoolId, campusId } = await getFeesContext(viewer);

  const { data: payment } = await admin
    .from('fee_payments')
    .select('id, school_id, invoice_id, student_id, status')
    .eq('id', paymentId)
    .maybeSingle();

  if (!payment || payment.school_id !== schoolId) {
    throw new ApiError(404, 'not_found', 'Payment not found.');
  }

  if (campusId) {
    const { data: student } = await admin
      .from('students')
      .select('campus_id')
      .eq('id', payment.student_id)
      .maybeSingle();
    if (!student || student.campus_id !== campusId) {
      throw new ApiError(404, 'not_found', 'Payment not found.');
    }
  }

  if (payment.status !== 'verified') {
    throw new ApiError(422, 'invalid_status', 'Only verified payments can be refunded.');
  }

  const { error } = await admin
    .from('fee_payments')
    .update({ status: 'refunded' })
    .eq('id', paymentId);

  if (error) {
    throw new ApiError(500, 'refund_failed', `Could not refund the payment: ${error.message}`);
  }

  return { invoiceId: payment.invoice_id };
}

export async function listFeeStructures(
  viewer: FeesViewer,
  options?: { academicYearId?: string; classId?: string }
): Promise<FeeStructureRow[]> {
  const admin = createAdminClient();
  const { schoolId, academicYearId } = await getFeesContext(viewer);

  let query = admin
    .from('fee_structures')
    .select(
      'id, academic_year_id, class_id, name, amount_paisa, is_active, created_at, classes!inner(name, level), academic_years!inner(name)'
    )
    .eq('school_id', schoolId)
    .eq('academic_year_id', options?.academicYearId ?? academicYearId ?? '')
    .order('name', { ascending: true });

  if (options?.classId) query = query.eq('class_id', options.classId);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to list fee structures: ${error.message}`);

  return (data ?? [])
    .map((row) => {
      const cls = row.classes as unknown as { name: string; level: number } | null;
      const year = row.academic_years as unknown as { name: string } | null;
      return {
        id: row.id,
        academicYearId: row.academic_year_id,
        academicYearName: year?.name ?? '—',
        classId: row.class_id,
        className: cls?.name ?? '—',
        name: row.name,
        amountPaisa: Number(row.amount_paisa),
        isActive: row.is_active,
        createdAt: row.created_at,
      };
    })
    .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));
}

export async function createFeeStructure(
  input: FeeStructureCreateInput,
  viewer: FeesViewer
): Promise<FeeStructureRow> {
  const admin = createAdminClient();
  const { schoolId } = await getFeesContext(viewer);

  const { data: cls } = await admin
    .from('classes')
    .select('id, school_id')
    .eq('id', input.classId)
    .maybeSingle();

  if (!cls || cls.school_id !== schoolId) {
    throw new ApiError(404, 'not_found', 'Class not found.');
  }

  const { data, error } = await admin
    .from('fee_structures')
    .insert({
      school_id: schoolId,
      academic_year_id: input.academicYearId,
      class_id: input.classId,
      name: input.name.trim(),
      amount_paisa: input.amountPaisa,
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(
        409,
        'duplicate',
        'A fee with this name already exists for that class and year.'
      );
    }
    throw new ApiError(
      500,
      'create_failed',
      `Could not create the fee structure: ${error.message}`
    );
  }

  const structures = await listFeeStructures(viewer, { academicYearId: input.academicYearId });
  const created = structures.find((row) => row.id === data.id);
  if (!created) {
    throw new ApiError(500, 'create_failed', 'Could not load the new fee structure.');
  }
  return created;
}

export async function updateFeeStructure(
  structureId: string,
  input: FeeStructureUpdateInput,
  viewer: FeesViewer
): Promise<FeeStructureRow> {
  const admin = createAdminClient();
  const { schoolId } = await getFeesContext(viewer);

  const { data: existing } = await admin
    .from('fee_structures')
    .select('id, school_id, academic_year_id')
    .eq('id', structureId)
    .maybeSingle();

  if (!existing || existing.school_id !== schoolId) {
    throw new ApiError(404, 'not_found', 'Fee structure not found.');
  }

  const { error } = await admin
    .from('fee_structures')
    .update({
      name: input.name.trim(),
      amount_paisa: input.amountPaisa,
      is_active: input.isActive,
    })
    .eq('id', structureId);

  if (error) {
    throw new ApiError(
      500,
      'update_failed',
      `Could not update the fee structure: ${error.message}`
    );
  }

  const structures = await listFeeStructures(viewer, {
    academicYearId: existing.academic_year_id,
  });
  const updated = structures.find((row) => row.id === structureId);
  if (!updated) {
    throw new ApiError(500, 'update_failed', 'Could not load the updated fee structure.');
  }
  return updated;
}
