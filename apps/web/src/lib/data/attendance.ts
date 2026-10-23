import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type { AttendanceStatus } from '@jeb/shared/constants';
import type { AttendanceMarkInput } from '@jeb/shared/schemas';
import {
  getCurrentAcademicYear,
  getCallerScope,
  getSectionContext,
  listSectionsForYear,
  listTeacherSectionIds,
  type AcademicYearOption,
  type SectionContext,
  type SectionOption,
} from './reference';
import { assertTeacherSectionAccess, type Viewer } from './students';

export interface RosterEntry {
  studentId: string;
  studentCode: string;
  fullName: string;
  rollNumber: number;
  status: AttendanceStatus | null;
  remarks: string | null;
}

export interface SectionRoster {
  section: SectionContext;
  date: string;
  entries: RosterEntry[];
  markedCount: number;
}

export interface AttendanceHistoryRow {
  id: string;
  date: string;
  status: AttendanceStatus;
  remarks: string | null;
}

export interface AttendanceHistory {
  rows: AttendanceHistoryRow[];
  summary: {
    present: number;
    absent: number;
    late: number;
    approvedLeave: number;
    total: number;
  };
}

export async function listAttendanceSections(viewer: Viewer): Promise<{
  year: AcademicYearOption | null;
  sections: SectionOption[];
}> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return { year: null, sections: [] };

  let sections = await listSectionsForYear(schoolId, year.id, { campusId });

  const isAdminLike = viewer.roles.includes('admin') || viewer.roles.includes('accountant');
  if (!isAdminLike && viewer.roles.includes('teacher')) {
    const allowed = new Set(await listTeacherSectionIds(viewer.userId, year.id));
    sections = sections.filter((section) => allowed.has(section.id));
  }

  return { year, sections };
}

async function assertSectionAccess(viewer: Viewer, section: SectionContext): Promise<void> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  if (section.schoolId !== schoolId) {
    throw new ApiError(404, 'not_found', 'Section not found.');
  }
  if (campusId && section.campusId && section.campusId !== campusId) {
    throw new ApiError(404, 'not_found', 'Section not found.');
  }
  await assertTeacherSectionAccess(viewer, section.id, section.academicYearId);
}

export async function getSectionRoster(
  sectionId: string,
  date: string,
  viewer: Viewer
): Promise<SectionRoster> {
  const section = await getSectionContext(sectionId);
  if (!section) {
    throw new ApiError(404, 'not_found', 'Section not found.');
  }
  await assertSectionAccess(viewer, section);

  const admin = createAdminClient();

  const { campusId } = await getCallerScope(viewer.userId);

  const { data: enrollments, error } = await admin
    .from('student_enrollments')
    .select('student_id, roll_number, students!inner(full_name, student_code, campus_id)')
    .eq('section_id', sectionId)
    .eq('academic_year_id', section.academicYearId)
    .eq('status', 'active')
    .order('roll_number', { ascending: true });

  if (error) throw new Error(`Failed to load section roster: ${error.message}`);

  const visibleEnrollments = (enrollments ?? []).filter((row) => {
    if (!campusId) return true;
    const student = row.students as unknown as { campus_id: string | null };
    return student.campus_id === campusId;
  });

  const studentIds = visibleEnrollments.map((row) => row.student_id);
  const marksByStudent = new Map<string, { status: AttendanceStatus; remarks: string | null }>();

  if (studentIds.length > 0) {
    const { data: marks, error: marksError } = await admin
      .from('student_attendance')
      .select('student_id, status, remarks')
      .eq('attendance_date', date)
      .is('period_no', null)
      .in('student_id', studentIds);

    if (marksError) throw new Error(`Failed to load attendance: ${marksError.message}`);
    for (const mark of marks ?? []) {
      marksByStudent.set(mark.student_id, {
        status: mark.status as AttendanceStatus,
        remarks: mark.remarks,
      });
    }
  }

  const entries: RosterEntry[] = visibleEnrollments.map((row) => {
    const student = row.students as unknown as { full_name: string; student_code: string };
    const mark = marksByStudent.get(row.student_id);
    return {
      studentId: row.student_id,
      studentCode: student.student_code,
      fullName: student.full_name,
      rollNumber: row.roll_number,
      status: mark?.status ?? null,
      remarks: mark?.remarks ?? null,
    };
  });

  return {
    section,
    date,
    entries,
    markedCount: entries.filter((entry) => entry.status !== null).length,
  };
}

export async function saveAttendance(
  input: AttendanceMarkInput,
  viewer: Viewer
): Promise<{ saved: number; updated: number; created: number }> {
  const section = await getSectionContext(input.sectionId);
  if (!section) {
    throw new ApiError(404, 'not_found', 'Section not found.');
  }
  await assertSectionAccess(viewer, section);

  const admin = createAdminClient();
  const { campusId } = await getCallerScope(viewer.userId);
  const studentIds = [...new Set(input.entries.map((entry) => entry.studentId))];

  const { data: enrollments, error } = await admin
    .from('student_enrollments')
    .select('id, student_id, students!left(campus_id)')
    .eq('section_id', input.sectionId)
    .eq('academic_year_id', section.academicYearId)
    .eq('status', 'active')
    .in('student_id', studentIds);

  if (error) throw new Error(`Failed to verify the roster: ${error.message}`);

  const enrollmentRows = (enrollments ?? []).filter((row) => {
    if (!campusId) return true;
    const student = row.students as unknown as { campus_id: string | null } | null;
    return student?.campus_id === campusId;
  });

  const enrollmentByStudent = new Map(
    enrollmentRows.map((row) => [row.student_id, row.id] as const)
  );
  const invalid = studentIds.filter((id) => !enrollmentByStudent.has(id));
  if (invalid.length > 0) {
    throw new ApiError(
      422,
      'invalid_entries',
      'Some students are not actively enrolled in this section.'
    );
  }

  const { data: existing, error: existingError } = await admin
    .from('student_attendance')
    .select('id, student_id')
    .eq('attendance_date', input.date)
    .is('period_no', null)
    .in('student_id', studentIds);

  if (existingError)
    throw new Error(`Failed to load existing attendance: ${existingError.message}`);

  const existingByStudent = new Map((existing ?? []).map((row) => [row.student_id, row.id]));

  let created = 0;
  let updated = 0;

  for (const entry of input.entries) {
    const remarks = entry.remarks?.trim() ? entry.remarks.trim() : null;
    const existingId = existingByStudent.get(entry.studentId);

    if (existingId) {
      const { error: updateError } = await admin
        .from('student_attendance')
        .update({
          status: entry.status,
          remarks,
          recorded_by: viewer.userId,
        })
        .eq('id', existingId);

      if (updateError) {
        throw new ApiError(
          500,
          'save_failed',
          `Could not update attendance: ${updateError.message}`
        );
      }
      updated += 1;
      continue;
    }

    const { error: insertError } = await admin.from('student_attendance').insert({
      student_id: entry.studentId,
      enrollment_id: enrollmentByStudent.get(entry.studentId) ?? null,
      attendance_date: input.date,
      period_no: null,
      status: entry.status,
      remarks,
      recorded_by: viewer.userId,
    });

    if (insertError) {
      if (insertError.code === '23505') {
        const { error: retryError } = await admin
          .from('student_attendance')
          .update({ status: entry.status, remarks, recorded_by: viewer.userId })
          .eq('student_id', entry.studentId)
          .eq('attendance_date', input.date)
          .is('period_no', null);

        if (retryError) {
          throw new ApiError(
            500,
            'save_failed',
            `Could not save attendance: ${retryError.message}`
          );
        }
        updated += 1;
        continue;
      }
      throw new ApiError(500, 'save_failed', `Could not save attendance: ${insertError.message}`);
    }
    created += 1;
  }

  return { saved: created + updated, updated, created };
}

export async function getStudentAttendanceHistory(
  studentId: string,
  schoolId: string,
  limit = 30
): Promise<AttendanceHistory> {
  const admin = createAdminClient();
  const year = await getCurrentAcademicYear(schoolId);

  const empty: AttendanceHistory = {
    rows: [],
    summary: { present: 0, absent: 0, late: 0, approvedLeave: 0, total: 0 },
  };
  if (!year) return empty;

  const { data: yearRow } = await admin
    .from('academic_years')
    .select('starts_on, ends_on')
    .eq('id', year.id)
    .maybeSingle();

  if (!yearRow) return empty;

  const { data, error } = await admin
    .from('student_attendance')
    .select('id, attendance_date, status, remarks')
    .eq('student_id', studentId)
    .is('period_no', null)
    .gte('attendance_date', yearRow.starts_on)
    .lte('attendance_date', yearRow.ends_on)
    .order('attendance_date', { ascending: false });

  if (error) throw new Error(`Failed to load attendance history: ${error.message}`);

  const summary = { present: 0, absent: 0, late: 0, approvedLeave: 0, total: 0 };
  for (const row of data ?? []) {
    summary.total += 1;
    if (row.status === 'present') summary.present += 1;
    else if (row.status === 'absent') summary.absent += 1;
    else if (row.status === 'late') summary.late += 1;
    else if (row.status === 'approved_leave') summary.approvedLeave += 1;
  }

  const rows: AttendanceHistoryRow[] = (data ?? []).slice(0, limit).map((row) => ({
    id: row.id,
    date: row.attendance_date,
    status: row.status as AttendanceStatus,
    remarks: row.remarks,
  }));

  return { rows, summary };
}
