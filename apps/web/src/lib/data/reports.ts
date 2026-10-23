import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import {
  getCurrentAcademicYear,
  getCallerScope,
  listStudentIdsForCampus,
  listTeacherSectionIds,
} from './reference';
import type { Viewer } from './students';

function isAdminLike(viewer: Viewer): boolean {
  return viewer.roles.includes('admin') || viewer.roles.includes('accountant');
}

function isTeacherOnly(viewer: Viewer): boolean {
  return !isAdminLike(viewer) && viewer.roles.includes('teacher');
}

export interface AttendanceReportRow {
  sectionId: string;
  sectionName: string;
  className: string;
  level: number;
  total: number;
  present: number;
  absent: number;
  late: number;
  approvedLeave: number;
  rate: number;
}

export interface AttendanceReport {
  rows: AttendanceReportRow[];
  totals: Omit<AttendanceReportRow, 'sectionId' | 'sectionName' | 'className' | 'level'>;
  from: string;
  to: string;
}

export async function getAttendanceReport(
  viewer: Viewer,
  options: { from: string; to: string; classId?: string; sectionId?: string }
): Promise<AttendanceReport> {
  if (!isAdminLike(viewer)) {
    throw new ApiError(403, 'forbidden', 'You cannot view attendance reports.');
  }

  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) {
    return {
      rows: [],
      totals: { total: 0, present: 0, absent: 0, late: 0, approvedLeave: 0, rate: 0 },
      from: options.from,
      to: options.to,
    };
  }

  const admin = createAdminClient();
  let enrollmentQuery = admin
    .from('student_enrollments')
    .select(
      'student_id, section_id, sections(name), classes(name, level), students!inner(campus_id)'
    )
    .eq('academic_year_id', year.id)
    .eq('status', 'active');
  if (options.sectionId) enrollmentQuery = enrollmentQuery.eq('section_id', options.sectionId);
  else if (options.classId) enrollmentQuery = enrollmentQuery.eq('class_id', options.classId);

  const { data: enrollments, error: enrollmentError } = await enrollmentQuery;
  if (enrollmentError) throw new Error(`Failed to load enrollments: ${enrollmentError.message}`);

  const sectionOf = new Map<
    string,
    { sectionId: string; sectionName: string; className: string; level: number }
  >();
  const studentIds: string[] = [];
  for (const enrollment of enrollments ?? []) {
    if (campusId) {
      const student = enrollment.students as unknown as { campus_id: string | null };
      if (student.campus_id !== campusId) continue;
    }
    const section = enrollment.sections as unknown as { name: string } | null;
    const cls = enrollment.classes as unknown as { name: string; level: number } | null;
    studentIds.push(enrollment.student_id);
    sectionOf.set(enrollment.student_id, {
      sectionId: enrollment.section_id,
      sectionName: section?.name ?? '—',
      className: cls?.name ?? '—',
      level: cls?.level ?? 99,
    });
  }

  const totals = { total: 0, present: 0, absent: 0, late: 0, approvedLeave: 0, rate: 0 };
  const bySection = new Map<string, AttendanceReportRow>();

  if (studentIds.length > 0) {
    const { data: attendance, error: attendanceError } = await admin
      .from('student_attendance')
      .select('student_id, status')
      .gte('attendance_date', options.from)
      .lte('attendance_date', options.to)
      .in('student_id', studentIds);
    if (attendanceError) throw new Error(`Failed to load attendance: ${attendanceError.message}`);

    for (const mark of attendance ?? []) {
      const section = sectionOf.get(mark.student_id);
      if (!section) continue;
      let row = bySection.get(section.sectionId);
      if (!row) {
        row = { ...section, total: 0, present: 0, absent: 0, late: 0, approvedLeave: 0, rate: 0 };
        bySection.set(section.sectionId, row);
      }
      row.total += 1;
      totals.total += 1;
      if (mark.status === 'present') {
        row.present += 1;
        totals.present += 1;
      } else if (mark.status === 'absent') {
        row.absent += 1;
        totals.absent += 1;
      } else if (mark.status === 'late') {
        row.late += 1;
        totals.late += 1;
      } else if (mark.status === 'approved_leave') {
        row.approvedLeave += 1;
        totals.approvedLeave += 1;
      }
    }
  }

  const rows = [...bySection.values()]
    .map((row) => ({
      ...row,
      rate: row.total > 0 ? Math.round(((row.present + row.late) / row.total) * 1000) / 10 : 0,
    }))
    .sort(
      (a, b) =>
        a.level - b.level ||
        a.className.localeCompare(b.className) ||
        a.sectionName.localeCompare(b.sectionName)
    );

  totals.rate =
    totals.total > 0 ? Math.round(((totals.present + totals.late) / totals.total) * 1000) / 10 : 0;

  return { rows, totals, from: options.from, to: options.to };
}

export interface FinancialReportRow {
  classId: string | null;
  className: string;
  level: number;
  invoiceCount: number;
  billedPaisa: number;
  collectedPaisa: number;
  outstandingPaisa: number;
}

export interface FinancialReport {
  rows: FinancialReportRow[];
  totals: {
    invoiceCount: number;
    billedPaisa: number;
    collectedPaisa: number;
    outstandingPaisa: number;
  };
}

export async function getFinancialReport(viewer: Viewer): Promise<FinancialReport> {
  if (!isAdminLike(viewer)) {
    throw new ApiError(403, 'forbidden', 'You cannot view financial reports.');
  }

  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) {
    return {
      rows: [],
      totals: { invoiceCount: 0, billedPaisa: 0, collectedPaisa: 0, outstandingPaisa: 0 },
    };
  }

  const admin = createAdminClient();
  const campusStudentIds = campusId ? listStudentIdsForCampus(schoolId, campusId) : null;
  const allowedIds = campusStudentIds ? new Set(await campusStudentIds) : null;

  const [{ data: invoices, error: invoiceError }, { data: enrollments }] = await Promise.all([
    admin
      .from('invoice_balances')
      .select('student_id, net_paisa, paid_paisa, balance_paisa')
      .eq('school_id', schoolId)
      .eq('academic_year_id', year.id)
      .neq('status', 'cancelled'),
    admin
      .from('student_enrollments')
      .select('student_id, class_id, classes(name, level)')
      .eq('academic_year_id', year.id)
      .eq('status', 'active'),
  ]);
  if (invoiceError) throw new Error(`Failed to load invoices: ${invoiceError.message}`);

  const classOf = new Map<string, { classId: string | null; className: string; level: number }>();
  for (const enrollment of enrollments ?? []) {
    if (allowedIds && !allowedIds.has(enrollment.student_id)) continue;
    const cls = enrollment.classes as unknown as { name: string; level: number } | null;
    classOf.set(enrollment.student_id, {
      classId: enrollment.class_id,
      className: cls?.name ?? '—',
      level: cls?.level ?? 99,
    });
  }

  const totals = { invoiceCount: 0, billedPaisa: 0, collectedPaisa: 0, outstandingPaisa: 0 };
  const byClass = new Map<string, FinancialReportRow>();

  for (const invoice of invoices ?? []) {
    if (allowedIds && !allowedIds.has(invoice.student_id)) continue;
    const cls = classOf.get(invoice.student_id) ?? {
      classId: null,
      className: 'Unassigned',
      level: 99,
    };
    const key = cls.classId ?? 'unassigned';
    let row = byClass.get(key);
    if (!row) {
      row = {
        classId: cls.classId,
        className: cls.className,
        level: cls.level,
        invoiceCount: 0,
        billedPaisa: 0,
        collectedPaisa: 0,
        outstandingPaisa: 0,
      };
      byClass.set(key, row);
    }
    row.invoiceCount += 1;
    row.billedPaisa += Number(invoice.net_paisa);
    row.collectedPaisa += Number(invoice.paid_paisa);
    row.outstandingPaisa += Number(invoice.balance_paisa);
    totals.invoiceCount += 1;
    totals.billedPaisa += Number(invoice.net_paisa);
    totals.collectedPaisa += Number(invoice.paid_paisa);
    totals.outstandingPaisa += Number(invoice.balance_paisa);
  }

  const rows = [...byClass.values()].sort(
    (a, b) => a.level - b.level || a.className.localeCompare(b.className)
  );

  return { rows, totals };
}

export interface AcademicReportRow {
  subjectId: string;
  subjectName: string;
  resultsCount: number;
  avgPercent: number;
  highestPercent: number;
  lowestPercent: number;
}

export async function getAcademicReport(
  viewer: Viewer,
  options: { sectionId?: string; subjectId?: string } = {}
): Promise<AcademicReportRow[]> {
  if (!viewer.roles.includes('admin') && !viewer.roles.includes('teacher')) {
    throw new ApiError(403, 'forbidden', 'You cannot view academic reports.');
  }

  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return [];

  const admin = createAdminClient();
  let query = admin
    .from('assessment_results')
    .select(
      'marks_obtained, students!inner(campus_id), assessments!inner(academic_year_id, total_marks, subject_id, section_id, subjects(name))'
    )
    .eq('assessments.academic_year_id', year.id);

  if (options.sectionId) query = query.eq('assessments.section_id', options.sectionId);
  if (options.subjectId) query = query.eq('assessments.subject_id', options.subjectId);

  if (isTeacherOnly(viewer)) {
    const sectionIds = await listTeacherSectionIds(viewer.userId, year.id);
    if (sectionIds.length === 0) return [];
    query = query.in('assessments.section_id', sectionIds);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load results: ${error.message}`);

  const bySubject = new Map<string, { name: string; percents: number[] }>();
  for (const result of data ?? []) {
    if (campusId) {
      const student = result.students as unknown as { campus_id: string | null };
      if (student.campus_id !== campusId) continue;
    }
    const assessment = result.assessments as unknown as {
      total_marks: number;
      subject_id: string;
      subjects: { name: string } | null;
    };
    if (!assessment.total_marks || assessment.total_marks <= 0) continue;
    const percent = (Number(result.marks_obtained) / assessment.total_marks) * 100;
    let entry = bySubject.get(assessment.subject_id);
    if (!entry) {
      entry = { name: assessment.subjects?.name ?? '—', percents: [] };
      bySubject.set(assessment.subject_id, entry);
    }
    entry.percents.push(percent);
  }

  return [...bySubject.entries()]
    .map(([subjectId, entry]) => {
      const sum = entry.percents.reduce((acc, value) => acc + value, 0);
      return {
        subjectId,
        subjectName: entry.name,
        resultsCount: entry.percents.length,
        avgPercent: Math.round((sum / entry.percents.length) * 10) / 10,
        highestPercent: Math.round(Math.max(...entry.percents) * 10) / 10,
        lowestPercent: Math.round(Math.min(...entry.percents) * 10) / 10,
      };
    })
    .sort((a, b) => b.avgPercent - a.avgPercent || a.subjectName.localeCompare(b.subjectName));
}

export interface StaffSummary {
  byRole: { role: string; count: number }[];
  byStatus: { status: string; count: number }[];
  totalUsers: number;
  attendance: { total: number; present: number; absent: number; late: number; leave: number };
}

export async function getStaffSummary(viewer: Viewer): Promise<StaffSummary> {
  if (!viewer.roles.includes('admin')) {
    throw new ApiError(403, 'forbidden', 'You cannot view staff reports.');
  }

  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const admin = createAdminClient();

  let profileQuery = admin.from('profiles').select('id, status').eq('school_id', schoolId);
  if (campusId) profileQuery = profileQuery.eq('campus_id', campusId);

  const [{ data: profiles, error: profileError }, { data: roleRows }] = await Promise.all([
    profileQuery,
    admin.from('user_roles').select('user_id, role'),
  ]);
  if (profileError) throw new Error(`Failed to load profiles: ${profileError.message}`);

  const schoolUserIds = new Set((profiles ?? []).map((profile) => profile.id));

  const roleCounts = new Map<string, number>();
  const roleUsers = new Set<string>();
  for (const row of roleRows ?? []) {
    if (!schoolUserIds.has(row.user_id)) continue;
    roleUsers.add(row.user_id);
    roleCounts.set(row.role, (roleCounts.get(row.role) ?? 0) + 1);
  }

  const statusCounts = new Map<string, number>();
  for (const profile of profiles ?? []) {
    statusCounts.set(profile.status, (statusCounts.get(profile.status) ?? 0) + 1);
  }

  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const { data: staffAttendance } = await admin
    .from('staff_attendance')
    .select('staff_id, status')
    .gte('attendance_date', since);

  const attendance = { total: 0, present: 0, absent: 0, late: 0, leave: 0 };
  for (const mark of staffAttendance ?? []) {
    if (!schoolUserIds.has(mark.staff_id)) continue;
    attendance.total += 1;
    if (mark.status === 'present') attendance.present += 1;
    else if (mark.status === 'absent') attendance.absent += 1;
    else if (mark.status === 'late') attendance.late += 1;
    else if (mark.status === 'leave') attendance.leave += 1;
  }

  return {
    byRole: [...roleCounts.entries()]
      .map(([role, count]) => ({ role, count }))
      .sort((a, b) => b.count - a.count),
    byStatus: [...statusCounts.entries()]
      .map(([status, count]) => ({ status, count }))
      .sort((a, b) => a.status.localeCompare(b.status)),
    totalUsers: profiles?.length ?? 0,
    attendance,
  };
}
