import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import { generateTempPassword } from '@/lib/api/password';
import { PAGINATION_DEFAULT_LIMIT } from '@jeb/shared/constants';
import type {
  AccountStatus,
  EnrollmentStatus,
  Gender,
  StudentStatus,
  UserRole,
} from '@jeb/shared/constants';
import type {
  EnrollmentCreateInput,
  StudentCreateInput,
  StudentUpdateInput,
} from '@jeb/shared/schemas';
import { deriveAuthEmail } from '@jeb/shared/utils';
import { getCurrentAcademicYear, isTeacherOfSection, listTeacherSectionIds } from './reference';

export interface Viewer {
  userId: string;
  roles: UserRole[];
  campusId?: string | null;
}

export interface StudentEnrollmentSummary {
  id: string;
  rollNumber: number;
  status: EnrollmentStatus;
  className: string;
  sectionName: string;
  academicYearName: string;
}

export interface StudentListRow {
  id: string;
  studentCode: string;
  admissionNo: string;
  fullName: string;
  gender: Gender | null;
  guardianName: string | null;
  guardianPhone: string | null;
  status: StudentStatus;
  createdAt: string;
  enrollment: StudentEnrollmentSummary | null;
  hasAccount: boolean;
}

export interface StudentListResult {
  rows: StudentListRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface StudentDetail {
  id: string;
  schoolId: string;
  campusId: string | null;
  studentCode: string;
  admissionNo: string;
  fullName: string;
  gender: Gender | null;
  dob: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  guardianEmail: string | null;
  address: string | null;
  admissionDate: string;
  status: StudentStatus;
  profileId: string | null;
  createdAt: string;
  account: { id: string; username: string; status: AccountStatus } | null;
}

export interface EnrollmentDetail {
  id: string;
  academicYearId: string;
  academicYearName: string;
  classId: string;
  className: string;
  sectionId: string;
  sectionName: string;
  rollNumber: number;
  status: EnrollmentStatus;
  enrolledOn: string;
  exitedOn: string | null;
}

function normalize(value: string | undefined | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

function isAdminLike(viewer: Viewer): boolean {
  return viewer.roles.includes('admin') || viewer.roles.includes('accountant');
}

function isStaff(viewer: Viewer): boolean {
  return isAdminLike(viewer) || viewer.roles.includes('teacher');
}

async function getCallerProfile(
  userId: string
): Promise<{ school_id: string; campus_id: string | null }> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('profiles')
    .select('school_id, campus_id')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    throw new ApiError(500, 'internal_error', 'Could not resolve your school.');
  }
  return data;
}

export async function getStudentOrThrow(id: string): Promise<StudentDetail> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('students')
    .select(
      'id, school_id, campus_id, student_code, admission_no, full_name, gender, dob, guardian_name, guardian_phone, guardian_email, address, admission_date, status, profile_id, created_at'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to load student: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Student not found.');

  let account: StudentDetail['account'] = null;
  if (data.profile_id) {
    const { data: profile } = await admin
      .from('profiles')
      .select('id, username, status')
      .eq('id', data.profile_id)
      .maybeSingle();
    account = profile
      ? { id: profile.id, username: profile.username, status: profile.status as AccountStatus }
      : null;
  }

  return {
    id: data.id,
    schoolId: data.school_id,
    campusId: data.campus_id,
    studentCode: data.student_code,
    admissionNo: data.admission_no,
    fullName: data.full_name,
    gender: data.gender as Gender | null,
    dob: data.dob,
    guardianName: data.guardian_name,
    guardianPhone: data.guardian_phone,
    guardianEmail: data.guardian_email,
    address: data.address,
    admissionDate: data.admission_date,
    status: data.status as StudentStatus,
    profileId: data.profile_id,
    createdAt: data.created_at,
    account,
  };
}

export async function canReadStudent(viewer: Viewer, student: StudentDetail): Promise<boolean> {
  if (isAdminLike(viewer)) {
    const campusId =
      viewer.campusId === undefined
        ? (await getCallerProfile(viewer.userId)).campus_id
        : viewer.campusId;
    return !campusId || student.campusId === campusId;
  }

  if (viewer.roles.includes('student')) {
    return student.profileId === viewer.userId;
  }

  if (viewer.roles.includes('teacher')) {
    const year = await getCurrentAcademicYear(student.schoolId);
    if (!year) return false;

    const sectionIds = await listTeacherSectionIds(viewer.userId, year.id);
    if (sectionIds.length === 0) return false;

    const admin = createAdminClient();
    const { data } = await admin
      .from('student_enrollments')
      .select('id')
      .eq('student_id', student.id)
      .eq('academic_year_id', year.id)
      .eq('status', 'active')
      .in('section_id', sectionIds)
      .limit(1);

    return (data ?? []).length > 0;
  }

  return false;
}

export async function assertCanReadStudent(
  viewer: Viewer,
  studentId: string
): Promise<StudentDetail> {
  const student = await getStudentOrThrow(studentId);
  if (!(await canReadStudent(viewer, student))) {
    throw new ApiError(403, 'forbidden', 'You do not have access to this student.');
  }
  return student;
}

export async function listStudents(options: {
  viewer: Viewer;
  page?: number;
  limit?: number;
  search?: string;
  status?: StudentStatus;
  classId?: string;
  sectionId?: string;
}): Promise<StudentListResult> {
  const admin = createAdminClient();
  const callerProfile = await getCallerProfile(options.viewer.userId);
  const schoolId = callerProfile.school_id;
  const campusId = callerProfile.campus_id;
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.min(100, Math.max(1, options.limit ?? PAGINATION_DEFAULT_LIMIT));
  const from = (page - 1) * limit;
  const year = await getCurrentAcademicYear(schoolId);

  // Students can only ever see their own record.
  if (!isStaff(options.viewer)) {
    const { data } = await admin
      .from('students')
      .select('id')
      .eq('school_id', schoolId)
      .eq('profile_id', options.viewer.userId)
      .maybeSingle();

    if (!data) {
      return { rows: [], total: 0, page, limit, totalPages: 1 };
    }
    const own = await buildRows([data.id], schoolId, year?.id ?? null);
    return { rows: own, total: own.length, page, limit, totalPages: 1 };
  }

  // Enrollment-based filters / teacher scoping → candidate student ids
  let scopedIds: string[] | null = null;
  const teacherOnly = !isAdminLike(options.viewer);

  if (teacherOnly || options.classId || options.sectionId) {
    if (!year) {
      return { rows: [], total: 0, page, limit, totalPages: 1 };
    }

    let enrollmentQuery = admin
      .from('student_enrollments')
      .select('student_id')
      .eq('academic_year_id', year.id)
      .eq('status', 'active');

    if (teacherOnly) {
      const sectionIds = await listTeacherSectionIds(options.viewer.userId, year.id);
      if (sectionIds.length === 0) {
        return { rows: [], total: 0, page, limit, totalPages: 1 };
      }
      enrollmentQuery = enrollmentQuery.in('section_id', sectionIds);
    }
    if (options.classId) enrollmentQuery = enrollmentQuery.eq('class_id', options.classId);
    if (options.sectionId) enrollmentQuery = enrollmentQuery.eq('section_id', options.sectionId);

    const { data, error } = await enrollmentQuery;
    if (error) throw new Error(`Failed to filter students: ${error.message}`);
    scopedIds = [...new Set((data ?? []).map((row) => row.student_id))];

    if (scopedIds.length === 0) {
      return { rows: [], total: 0, page, limit, totalPages: 1 };
    }
  }

  let query = admin
    .from('students')
    .select(
      'id, student_code, admission_no, full_name, gender, guardian_name, guardian_phone, status, created_at, profile_id',
      { count: 'exact' }
    )
    .eq('school_id', schoolId)
    .order('full_name', { ascending: true })
    .range(from, from + limit - 1);

  if (campusId) query = query.eq('campus_id', campusId);
  if (options.status) query = query.eq('status', options.status);
  if (scopedIds) query = query.in('id', scopedIds);
  if (options.search) {
    const term = `%${options.search.replaceAll('%', '\\%').replaceAll('_', '\\_')}%`;
    query = query.or(
      `full_name.ilike.${term},student_code.ilike.${term},admission_no.ilike.${term},guardian_name.ilike.${term}`
    );
  }

  const { data: students, count, error } = await query;
  if (error) throw new Error(`Failed to list students: ${error.message}`);

  const ids = (students ?? []).map((row) => row.id);
  const enrollmentByStudent = await loadCurrentEnrollments(ids, year?.id ?? null);

  const rows: StudentListRow[] = (students ?? []).map((student) => ({
    id: student.id,
    studentCode: student.student_code,
    admissionNo: student.admission_no,
    fullName: student.full_name,
    gender: student.gender as Gender | null,
    guardianName: student.guardian_name,
    guardianPhone: student.guardian_phone,
    status: student.status as StudentStatus,
    createdAt: student.created_at,
    enrollment: enrollmentByStudent.get(student.id) ?? null,
    hasAccount: Boolean(student.profile_id),
  }));

  const total = count ?? 0;
  return { rows, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

async function loadCurrentEnrollments(
  studentIds: string[],
  academicYearId: string | null
): Promise<Map<string, StudentEnrollmentSummary>> {
  const map = new Map<string, StudentEnrollmentSummary>();
  if (studentIds.length === 0 || !academicYearId) return map;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('student_enrollments')
    .select(
      'id, student_id, roll_number, status, classes(name), sections(name), academic_years(name)'
    )
    .in('student_id', studentIds)
    .eq('academic_year_id', academicYearId);

  if (error) throw new Error(`Failed to load enrollments: ${error.message}`);

  for (const row of data ?? []) {
    if (map.has(row.student_id)) continue;
    const cls = row.classes as unknown as { name: string } | null;
    const section = row.sections as unknown as { name: string } | null;
    const yearRow = row.academic_years as unknown as { name: string } | null;
    map.set(row.student_id, {
      id: row.id,
      rollNumber: row.roll_number,
      status: row.status as EnrollmentStatus,
      className: cls?.name ?? '—',
      sectionName: section?.name ?? '—',
      academicYearName: yearRow?.name ?? '—',
    });
  }
  return map;
}

async function buildRows(
  studentIds: string[],
  schoolId: string,
  academicYearId: string | null
): Promise<StudentListRow[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('students')
    .select(
      'id, student_code, admission_no, full_name, gender, guardian_name, guardian_phone, status, created_at, profile_id'
    )
    .eq('school_id', schoolId)
    .in('id', studentIds);

  if (error) throw new Error(`Failed to load students: ${error.message}`);

  const enrollmentByStudent = await loadCurrentEnrollments(studentIds, academicYearId);

  return (data ?? []).map((student) => ({
    id: student.id,
    studentCode: student.student_code,
    admissionNo: student.admission_no,
    fullName: student.full_name,
    gender: student.gender as Gender | null,
    guardianName: student.guardian_name,
    guardianPhone: student.guardian_phone,
    status: student.status as StudentStatus,
    createdAt: student.created_at,
    enrollment: enrollmentByStudent.get(student.id) ?? null,
    hasAccount: Boolean(student.profile_id),
  }));
}

export async function listEnrollments(studentId: string): Promise<EnrollmentDetail[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('student_enrollments')
    .select(
      'id, academic_year_id, class_id, section_id, roll_number, status, enrolled_on, exited_on, classes(name), sections(name), academic_years(name)'
    )
    .eq('student_id', studentId)
    .order('enrolled_on', { ascending: false });

  if (error) throw new Error(`Failed to load enrollments: ${error.message}`);

  return (data ?? []).map((row) => {
    const cls = row.classes as unknown as { name: string } | null;
    const section = row.sections as unknown as { name: string } | null;
    const yearRow = row.academic_years as unknown as { name: string } | null;
    return {
      id: row.id,
      academicYearId: row.academic_year_id,
      academicYearName: yearRow?.name ?? '—',
      classId: row.class_id,
      className: cls?.name ?? '—',
      sectionId: row.section_id,
      sectionName: section?.name ?? '—',
      rollNumber: row.roll_number,
      status: row.status as EnrollmentStatus,
      enrolledOn: row.enrolled_on,
      exitedOn: row.exited_on,
    };
  });
}

async function generateStudentCode(schoolId: string): Promise<string> {
  const admin = createAdminClient();
  const year = await getCurrentAcademicYear(schoolId);
  const prefix = `JEB-${year?.name?.slice(0, 4) ?? new Date().getFullYear()}-`;

  const { data } = await admin
    .from('students')
    .select('student_code')
    .eq('school_id', schoolId)
    .like('student_code', `${prefix}%`)
    .order('student_code', { ascending: false })
    .limit(1)
    .maybeSingle();

  const lastNumber = data ? Number.parseInt(data.student_code.slice(prefix.length), 10) : 0;
  const next = Number.isFinite(lastNumber) ? lastNumber + 1 : 1;
  return `${prefix}${String(next).padStart(4, '0')}`;
}

export interface CreateStudentResult {
  studentId: string;
  studentCode: string;
  admissionNo: string;
  tempPassword: string | null;
  username: string | null;
}

export async function createStudent(
  input: StudentCreateInput,
  caller: Viewer
): Promise<CreateStudentResult> {
  const admin = createAdminClient();
  const callerProfile = await getCallerProfile(caller.userId);
  const schoolId = callerProfile.school_id;

  let campusId = callerProfile.campus_id;
  if (!campusId) {
    const requested = normalize(input.campusId);
    if (!requested) {
      throw new ApiError(400, 'campus_required', 'Select a campus for this student.');
    }
    const { data: campus } = await admin
      .from('campuses')
      .select('id')
      .eq('id', requested)
      .eq('school_id', schoolId)
      .maybeSingle();
    if (!campus) {
      throw new ApiError(400, 'campus_invalid', 'That campus is not part of your school.');
    }
    campusId = requested;
  }

  const explicitCode = normalize(input.studentCode);
  const explicitAdmission = normalize(input.admissionNo);

  let studentCode = explicitCode ?? (await generateStudentCode(schoolId));
  let admissionNo = explicitAdmission ?? studentCode;

  const baseRow = {
    school_id: schoolId,
    campus_id: campusId,
    full_name: input.fullName.trim(),
    gender: input.gender ? input.gender : null,
    dob: normalize(input.dob),
    guardian_name: normalize(input.guardianName),
    guardian_phone: normalize(input.guardianPhone),
    guardian_email: normalize(input.guardianEmail)?.toLowerCase() ?? null,
    address: normalize(input.address),
    admission_date: normalize(input.admissionDate) ?? new Date().toISOString().slice(0, 10),
    status: 'active',
  };

  let student: { id: string } | null = null;
  let lastError: { code?: string; message: string } | null = null;

  for (let attempt = 0; attempt < 3 && !student; attempt += 1) {
    const { data, error } = await admin
      .from('students')
      .insert({ ...baseRow, student_code: studentCode, admission_no: admissionNo })
      .select('id')
      .single();

    if (!error) {
      student = data;
      break;
    }

    lastError = error;

    const isCodeConflict =
      error.code === '23505' &&
      /student_code|admission_no/i.test(error.message) &&
      !explicitCode &&
      !explicitAdmission;

    if (!isCodeConflict) break;
    studentCode = await generateStudentCode(schoolId);
    admissionNo = studentCode;
  }

  if (!student) {
    if (lastError?.code === '23505') {
      throw new ApiError(
        409,
        'duplicate',
        'That student code or admission number is already in use.'
      );
    }
    throw new ApiError(
      500,
      'create_failed',
      lastError?.message ?? 'Could not register the student.'
    );
  }

  const studentId = student.id;

  if (input.enrollment) {
    try {
      await insertEnrollment(studentId, input.enrollment, schoolId, campusId);
    } catch (error) {
      await admin.from('students').delete().eq('id', studentId);
      throw error;
    }
  }

  let tempPassword: string | null = null;
  let username: string | null = null;

  if (input.account) {
    username = input.account.username;
    try {
      tempPassword = await attachAccount(studentId, input.account.username, input.fullName, {
        schoolId,
        campusId,
        grantedBy: caller.userId,
      });
    } catch (error) {
      await admin.from('students').delete().eq('id', studentId);
      throw error;
    }
  }

  return { studentId, studentCode, admissionNo, tempPassword, username };
}

async function insertEnrollment(
  studentId: string,
  input: EnrollmentCreateInput,
  schoolId: string,
  studentCampusId: string | null
): Promise<string> {
  const admin = createAdminClient();

  const { data: existing } = await admin
    .from('student_enrollments')
    .select('id')
    .eq('student_id', studentId)
    .eq('academic_year_id', input.academicYearId)
    .maybeSingle();

  if (existing) {
    throw new ApiError(
      409,
      'already_enrolled',
      'This student already has an enrollment for that academic year.'
    );
  }

  const { data: section } = await admin
    .from('sections')
    .select('id, class_id, campus_id, classes!inner(school_id)')
    .eq('id', input.sectionId)
    .maybeSingle();

  if (!section) {
    throw new ApiError(404, 'section_not_found', 'The selected section does not exist.');
  }

  const sectionClass = section.classes as unknown as { school_id: string };
  if (sectionClass.school_id !== schoolId || section.class_id !== input.classId) {
    throw new ApiError(422, 'invalid_section', 'The selected class and section do not match.');
  }

  if (section.campus_id && studentCampusId && section.campus_id !== studentCampusId) {
    throw new ApiError(
      422,
      'campus_mismatch',
      'That section belongs to a different campus than the student.'
    );
  }

  const { data, error } = await admin
    .from('student_enrollments')
    .insert({
      student_id: studentId,
      academic_year_id: input.academicYearId,
      class_id: input.classId,
      section_id: input.sectionId,
      roll_number: input.rollNumber,
      status: 'active',
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'roll_taken', 'That roll number is already taken in this section.');
    }
    throw new ApiError(500, 'enroll_failed', `Could not enroll the student: ${error.message}`);
  }

  return data.id;
}

async function attachAccount(
  studentId: string,
  username: string,
  fullName: string,
  options: { schoolId: string; campusId: string | null; grantedBy: string }
): Promise<string> {
  const admin = createAdminClient();

  const { data: existingUsername } = await admin
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();

  if (existingUsername) {
    throw new ApiError(409, 'username_taken', 'That username is already in use.');
  }

  const tempPassword = generateTempPassword();
  const email = deriveAuthEmail(username);

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    app_metadata: { role: 'student', school_id: options.schoolId },
  });

  if (createError || !created.user) {
    throw new ApiError(
      500,
      'create_failed',
      createError?.message ?? 'Could not create the account.'
    );
  }

  const userId = created.user.id;

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    school_id: options.schoolId,
    campus_id: options.campusId,
    username,
    full_name: fullName.trim(),
    status: 'active',
    must_change_password: true,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(userId);
    throw new ApiError(
      500,
      'create_failed',
      `Could not create the profile: ${profileError.message}`
    );
  }

  const { error: roleError } = await admin
    .from('user_roles')
    .insert({ user_id: userId, role: 'student', granted_by: options.grantedBy });

  if (roleError) {
    await admin.from('profiles').delete().eq('id', userId);
    await admin.auth.admin.deleteUser(userId);
    throw new ApiError(500, 'create_failed', `Could not assign the role: ${roleError.message}`);
  }

  const { error: linkError } = await admin
    .from('students')
    .update({ profile_id: userId })
    .eq('id', studentId);

  if (linkError) {
    await admin.from('profiles').delete().eq('id', userId);
    await admin.auth.admin.deleteUser(userId);
    throw new ApiError(500, 'create_failed', `Could not link the account: ${linkError.message}`);
  }

  return tempPassword;
}

export async function updateStudent(
  id: string,
  input: StudentUpdateInput,
  viewer: Viewer
): Promise<StudentDetail> {
  const admin = createAdminClient();
  const schoolId = (await getCallerProfile(viewer.userId)).school_id;
  const before = await getStudentOrThrow(id);

  if (before.schoolId !== schoolId) {
    throw new ApiError(404, 'not_found', 'Student not found.');
  }

  const { error } = await admin
    .from('students')
    .update({
      full_name: input.fullName.trim(),
      gender: input.gender ? input.gender : null,
      dob: normalize(input.dob),
      guardian_name: normalize(input.guardianName),
      guardian_phone: normalize(input.guardianPhone),
      guardian_email: normalize(input.guardianEmail)?.toLowerCase() ?? null,
      address: normalize(input.address),
      status: input.status,
    })
    .eq('id', id);

  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the student: ${error.message}`);
  }

  return getStudentOrThrow(id);
}

export async function createEnrollment(
  studentId: string,
  input: EnrollmentCreateInput,
  viewer: Viewer
): Promise<EnrollmentDetail> {
  const student = await getStudentOrThrow(studentId);
  const { school_id: schoolId } = await getCallerProfile(viewer.userId);

  if (student.schoolId !== schoolId) {
    throw new ApiError(404, 'not_found', 'Student not found.');
  }

  const enrollmentId = await insertEnrollment(studentId, input, schoolId, student.campusId);
  const all = await listEnrollments(studentId);
  const created = all.find((enrollment) => enrollment.id === enrollmentId);
  if (!created) {
    throw new ApiError(500, 'enroll_failed', 'Could not load the new enrollment.');
  }
  return created;
}

export async function updateEnrollmentStatus(
  studentId: string,
  enrollmentId: string,
  status: EnrollmentStatus,
  viewer: Viewer
): Promise<EnrollmentDetail> {
  const admin = createAdminClient();
  const student = await getStudentOrThrow(studentId);
  const schoolId = (await getCallerProfile(viewer.userId)).school_id;

  if (student.schoolId !== schoolId) {
    throw new ApiError(404, 'not_found', 'Student not found.');
  }

  const { data: enrollment } = await admin
    .from('student_enrollments')
    .select('id, status, exited_on')
    .eq('id', enrollmentId)
    .eq('student_id', studentId)
    .maybeSingle();

  if (!enrollment) {
    throw new ApiError(404, 'not_found', 'Enrollment not found.');
  }

  const today = new Date().toISOString().slice(0, 10);
  const { error } = await admin
    .from('student_enrollments')
    .update({
      status,
      exited_on: status === 'active' ? null : (enrollment.exited_on ?? today),
    })
    .eq('id', enrollmentId);

  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the enrollment: ${error.message}`);
  }

  const all = await listEnrollments(studentId);
  const updated = all.find((row) => row.id === enrollmentId);
  if (!updated) {
    throw new ApiError(500, 'update_failed', 'Could not load the updated enrollment.');
  }
  return updated;
}

export async function assertTeacherSectionAccess(
  viewer: Viewer,
  sectionId: string,
  academicYearId: string
): Promise<void> {
  if (isAdminLike(viewer)) return;

  const allowed =
    viewer.roles.includes('teacher') &&
    (await isTeacherOfSection(viewer.userId, sectionId, academicYearId));

  if (!allowed) {
    throw new ApiError(403, 'forbidden', 'You are not assigned to this section.');
  }
}

export { insertEnrollment };
