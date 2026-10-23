import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type {
  PayslipUpdateInput,
  PayrollRunCreateInput,
  SalaryProfileUpsertInput,
} from '@jeb/shared/schemas';
import { getSchoolIdForUser, getCallerScope, listUserIdsForCampus } from './reference';
import { listTeachers } from './academics';
import type { Viewer } from './students';

export type PayrollRunStatus = 'draft' | 'approved' | 'paid';

export interface StaffSalaryRow {
  userId: string;
  fullName: string;
  username: string;
  basicPaisa: number | null;
  allowancesPaisa: number | null;
  isActive: boolean;
  effectiveOn: string | null;
  notes: string | null;
  hasProfile: boolean;
}

export interface PayrollRunRow {
  id: string;
  periodYear: number;
  periodMonth: number;
  status: PayrollRunStatus;
  note: string | null;
  payslipCount: number;
  totalNetPaisa: number;
  approvedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

export interface PayslipRow {
  id: string;
  userId: string;
  fullName: string;
  username: string;
  basicPaisa: number;
  allowancesPaisa: number;
  deductionsPaisa: number;
  netPaisa: number;
  note: string | null;
}

export interface PayrollRunDetail {
  id: string;
  periodYear: number;
  periodMonth: number;
  status: PayrollRunStatus;
  note: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  payslips: PayslipRow[];
  totalNetPaisa: number;
}

export interface MyPayslipRow {
  id: string;
  runId: string;
  periodYear: number;
  periodMonth: number;
  runStatus: PayrollRunStatus;
  basicPaisa: number;
  allowancesPaisa: number;
  deductionsPaisa: number;
  netPaisa: number;
  paidAt: string | null;
  note: string | null;
}

export async function listStaffSalaries(viewer: Viewer): Promise<StaffSalaryRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const teachers = await listTeachers(viewer);
  if (teachers.length === 0) return [];

  const admin = createAdminClient();
  const { data: profiles, error } = await admin
    .from('salary_profiles')
    .select('user_id, basic_paisa, allowances_paisa, is_active, effective_on, notes')
    .eq('school_id', schoolId);
  if (error) throw new Error(`Failed to load salary profiles: ${error.message}`);

  const byUser = new Map((profiles ?? []).map((row) => [row.user_id, row]));

  return teachers.map((teacher) => {
    const profile = byUser.get(teacher.id);
    return {
      userId: teacher.id,
      fullName: teacher.fullName,
      username: teacher.username,
      basicPaisa: profile?.basic_paisa ?? null,
      allowancesPaisa: profile?.allowances_paisa ?? null,
      isActive: profile?.is_active ?? false,
      effectiveOn: profile?.effective_on ?? null,
      notes: profile?.notes ?? null,
      hasProfile: Boolean(profile),
    };
  });
}

async function assertTeacherUser(userId: string): Promise<void> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('user_roles')
    .select('user_id')
    .eq('user_id', userId)
    .eq('role', 'teacher')
    .maybeSingle();
  if (!data) {
    throw new ApiError(422, 'invalid_staff', 'Salary profiles can only be set for teachers.');
  }
}

export async function upsertSalaryProfile(
  input: SalaryProfileUpsertInput,
  viewer: Viewer
): Promise<void> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  await assertTeacherUser(input.userId);

  const admin = createAdminClient();

  if (campusId) {
    const { data: profile } = await admin
      .from('profiles')
      .select('school_id, campus_id')
      .eq('id', input.userId)
      .maybeSingle();
    if (!profile || profile.school_id !== schoolId || profile.campus_id !== campusId) {
      throw new ApiError(422, 'invalid_staff', 'That staff member is not in your campus.');
    }
  }
  const payload: Record<string, unknown> = {
    school_id: schoolId,
    user_id: input.userId,
    basic_paisa: input.basicPaisa,
    allowances_paisa: input.allowancesPaisa,
    notes: input.notes?.trim() ? input.notes.trim() : null,
    created_by: viewer.userId,
  };
  if (input.effectiveOn) payload.effective_on = input.effectiveOn;

  const { error } = await admin.from('salary_profiles').upsert(payload, { onConflict: 'user_id' });
  if (error) {
    throw new ApiError(500, 'upsert_failed', `Could not save the salary profile: ${error.message}`);
  }
}

export async function setSalaryProfileActive(
  userId: string,
  isActive: boolean,
  viewer: Viewer
): Promise<void> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const admin = createAdminClient();

  if (campusId) {
    const { data: profile } = await admin
      .from('profiles')
      .select('campus_id')
      .eq('id', userId)
      .maybeSingle();
    if (!profile || profile.campus_id !== campusId) {
      throw new ApiError(422, 'invalid_staff', 'That staff member is not in your campus.');
    }
  }

  const { data, error } = await admin
    .from('salary_profiles')
    .update({ is_active: isActive })
    .eq('user_id', userId)
    .eq('school_id', schoolId)
    .select('id')
    .maybeSingle();
  if (error) {
    throw new ApiError(
      500,
      'update_failed',
      `Could not update the salary profile: ${error.message}`
    );
  }
  if (!data) throw new ApiError(404, 'not_found', 'No salary profile found for this staff member.');
}

export async function listPayrollRuns(viewer: Viewer): Promise<PayrollRunRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();
  const { data: runs, error } = await admin
    .from('payroll_runs')
    .select('id, period_year, period_month, status, note, approved_at, paid_at, created_at')
    .eq('school_id', schoolId)
    .order('period_year', { ascending: false })
    .order('period_month', { ascending: false });
  if (error) throw new Error(`Failed to load payroll runs: ${error.message}`);
  if (!runs || runs.length === 0) return [];

  const { data: payslips, error: payslipError } = await admin
    .from('payslips')
    .select('run_id, net_paisa')
    .in(
      'run_id',
      runs.map((run) => run.id)
    );
  if (payslipError) throw new Error(`Failed to load payslip totals: ${payslipError.message}`);

  const counts = new Map<string, { count: number; total: number }>();
  for (const payslip of payslips ?? []) {
    const entry = counts.get(payslip.run_id) ?? { count: 0, total: 0 };
    entry.count += 1;
    entry.total += payslip.net_paisa ?? 0;
    counts.set(payslip.run_id, entry);
  }

  return runs.map((run) => ({
    id: run.id,
    periodYear: run.period_year,
    periodMonth: run.period_month,
    status: run.status as PayrollRunStatus,
    note: run.note,
    payslipCount: counts.get(run.id)?.count ?? 0,
    totalNetPaisa: counts.get(run.id)?.total ?? 0,
    approvedAt: run.approved_at,
    paidAt: run.paid_at,
    createdAt: run.created_at,
  }));
}

export async function createPayrollRun(
  input: PayrollRunCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const admin = createAdminClient();

  let profileQuery = admin
    .from('salary_profiles')
    .select('user_id, basic_paisa, allowances_paisa')
    .eq('school_id', schoolId)
    .eq('is_active', true);
  if (campusId) {
    const campusUserIds = await listUserIdsForCampus(schoolId, campusId);
    profileQuery = profileQuery.in('user_id', campusUserIds);
  }

  const { data: profiles, error: profileError } = await profileQuery;
  if (profileError) throw new Error(`Failed to load salary profiles: ${profileError.message}`);
  if (!profiles || profiles.length === 0) {
    throw new ApiError(422, 'no_salaries', 'Set at least one active salary profile first.');
  }

  const { data: run, error } = await admin
    .from('payroll_runs')
    .insert({
      school_id: schoolId,
      period_year: input.periodYear,
      period_month: input.periodMonth,
      note: input.note?.trim() ? input.note.trim() : null,
      created_by: viewer.userId,
    })
    .select('id')
    .single();
  if (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'duplicate_run', 'A payroll run already exists for this month.');
    }
    throw new ApiError(500, 'create_failed', `Could not create the payroll run: ${error.message}`);
  }

  const { error: payslipError } = await admin.from('payslips').insert(
    profiles.map((profile) => ({
      run_id: run.id,
      user_id: profile.user_id,
      basic_paisa: profile.basic_paisa,
      allowances_paisa: profile.allowances_paisa,
    }))
  );
  if (payslipError) {
    await admin.from('payroll_runs').delete().eq('id', run.id);
    throw new ApiError(
      500,
      'payslip_failed',
      `Could not generate payslips: ${payslipError.message}`
    );
  }

  return { id: run.id };
}

async function getRunOrThrow(id: string, schoolId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('payroll_runs')
    .select('id, period_year, period_month, status, note, approved_at, paid_at, created_at')
    .eq('id', id)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the payroll run: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Payroll run not found.');
  return data;
}

export async function getPayrollRunDetail(id: string, viewer: Viewer): Promise<PayrollRunDetail> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const run = await getRunOrThrow(id, schoolId);

  const admin = createAdminClient();
  const { data: payslips, error } = await admin
    .from('payslips')
    .select(
      'id, user_id, basic_paisa, allowances_paisa, deductions_paisa, net_paisa, note, staff:profiles!payslips_user_id_fkey(full_name, username, campus_id)'
    )
    .eq('run_id', id);
  if (error) throw new Error(`Failed to load payslips: ${error.message}`);

  const rows: PayslipRow[] = (payslips ?? [])
    .filter((payslip) => {
      if (!campusId) return true;
      const staff = payslip.staff as unknown as { campus_id: string | null } | null;
      return staff?.campus_id === campusId;
    })
    .map((payslip) => {
      const staff = payslip.staff as unknown as { full_name: string; username: string } | null;
      return {
        id: payslip.id,
        userId: payslip.user_id,
        fullName: staff?.full_name ?? 'Unknown',
        username: staff?.username ?? '',
        basicPaisa: payslip.basic_paisa,
        allowancesPaisa: payslip.allowances_paisa,
        deductionsPaisa: payslip.deductions_paisa,
        netPaisa: payslip.net_paisa ?? 0,
        note: payslip.note,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  return {
    id: run.id,
    periodYear: run.period_year,
    periodMonth: run.period_month,
    status: run.status as PayrollRunStatus,
    note: run.note,
    approvedAt: run.approved_at,
    paidAt: run.paid_at,
    createdAt: run.created_at,
    payslips: rows,
    totalNetPaisa: rows.reduce((sum, row) => sum + row.netPaisa, 0),
  };
}

export async function updatePayslip(
  id: string,
  input: PayslipUpdateInput,
  viewer: Viewer
): Promise<void> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const admin = createAdminClient();
  const { data: payslip, error } = await admin
    .from('payslips')
    .select('id, user_id, run:payroll_runs!inner(status, school_id)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the payslip: ${error.message}`);
  if (!payslip) throw new ApiError(404, 'not_found', 'Payslip not found.');

  const run = payslip.run as unknown as { status: PayrollRunStatus; school_id: string };
  if (run.school_id !== schoolId) throw new ApiError(404, 'not_found', 'Payslip not found.');
  if (campusId) {
    const { data: profile } = await admin
      .from('profiles')
      .select('campus_id')
      .eq('id', payslip.user_id)
      .maybeSingle();
    if (!profile || profile.campus_id !== campusId) {
      throw new ApiError(404, 'not_found', 'Payslip not found.');
    }
  }
  if (run.status !== 'draft') {
    throw new ApiError(
      409,
      'run_locked',
      'This payroll run is locked — only drafts can be edited.'
    );
  }

  const { error: updateError } = await admin
    .from('payslips')
    .update({
      deductions_paisa: input.deductionsPaisa,
      note: input.note?.trim() ? input.note.trim() : null,
    })
    .eq('id', id);
  if (updateError) {
    throw new ApiError(
      500,
      'update_failed',
      `Could not update the payslip: ${updateError.message}`
    );
  }
}

export async function approvePayrollRun(id: string, viewer: Viewer): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const run = await getRunOrThrow(id, schoolId);
  if (run.status !== 'draft') {
    throw new ApiError(409, 'invalid_status', 'Only draft runs can be approved.');
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from('payroll_runs')
    .update({
      status: 'approved',
      approved_by: viewer.userId,
      approved_at: new Date().toISOString(),
    })
    .eq('id', id);
  if (error) {
    throw new ApiError(
      500,
      'approve_failed',
      `Could not approve the payroll run: ${error.message}`
    );
  }
}

export async function markPayrollRunPaid(id: string, viewer: Viewer): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const run = await getRunOrThrow(id, schoolId);
  if (run.status !== 'approved') {
    throw new ApiError(409, 'invalid_status', 'Only approved runs can be marked as paid.');
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from('payroll_runs')
    .update({ status: 'paid', paid_at: new Date().toISOString() })
    .eq('id', id);
  if (error) {
    throw new ApiError(500, 'pay_failed', `Could not mark the run as paid: ${error.message}`);
  }
}

export async function listMyPayslips(viewer: Viewer): Promise<MyPayslipRow[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('payslips')
    .select(
      'id, run_id, basic_paisa, allowances_paisa, deductions_paisa, net_paisa, note, run:payroll_runs!inner(period_year, period_month, status, paid_at)'
    )
    .eq('user_id', viewer.userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(`Failed to load your payslips: ${error.message}`);

  return (data ?? []).map((payslip) => {
    const run = payslip.run as unknown as {
      period_year: number;
      period_month: number;
      status: PayrollRunStatus;
      paid_at: string | null;
    };
    return {
      id: payslip.id,
      runId: payslip.run_id,
      periodYear: run.period_year,
      periodMonth: run.period_month,
      runStatus: run.status,
      basicPaisa: payslip.basic_paisa,
      allowancesPaisa: payslip.allowances_paisa,
      deductionsPaisa: payslip.deductions_paisa,
      netPaisa: payslip.net_paisa ?? 0,
      paidAt: run.paid_at,
      note: payslip.note,
    };
  });
}
