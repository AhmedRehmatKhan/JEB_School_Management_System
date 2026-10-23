import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type { AssessmentType } from '@jeb/shared/constants';
import type {
  AssessmentCreateInput,
  AssessmentUpdateInput,
  AssessmentResultsSaveInput,
  LearningResourceCreateInput,
  LearningResourceUpdateInput,
} from '@jeb/shared/schemas';
import {
  getCurrentAcademicYear,
  getSchoolIdForUser,
  getCallerScope,
  getSectionContext,
  listSectionsForYear,
  listTeacherSectionIds,
  type AcademicYearOption,
  type SectionOption,
} from './reference';
import { assertTeacherSectionAccess, type Viewer } from './students';

export interface AssessmentListRow {
  id: string;
  title: string;
  type: AssessmentType;
  sectionId: string;
  sectionName: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  assessmentDate: string;
  totalMarks: number;
  isPublished: boolean;
  resultsReleasedAt: string | null;
  resultCount: number;
  averageMarks: number | null;
}

export interface AssessmentListResult {
  rows: AssessmentListRow[];
  total: number;
}

export interface AssessmentResultEntry {
  studentId: string;
  studentCode: string;
  fullName: string;
  rollNumber: number;
  marksObtained: number | null;
  remarks: string | null;
}

export interface AssessmentDetail {
  id: string;
  schoolId: string;
  academicYearId: string;
  section: {
    id: string;
    name: string;
    classId: string;
    className: string;
    level: number;
  };
  subject: { id: string; code: string; name: string };
  teacherId: string | null;
  title: string;
  description: string | null;
  type: AssessmentType;
  totalMarks: number;
  assessmentDate: string;
  isPublished: boolean;
  resultsReleasedAt: string | null;
  entries: AssessmentResultEntry[];
}

export interface LearningResourceRow {
  id: string;
  classId: string | null;
  className: string | null;
  subjectId: string | null;
  subjectName: string | null;
  title: string;
  description: string | null;
  filePath: string;
  fileName: string;
  fileSize: number;
  mimeType: string | null;
  isPublished: boolean;
  uploadedBy: string | null;
  uploaderName: string | null;
  createdAt: string;
}

function isAdminLike(viewer: Viewer): boolean {
  return viewer.roles.includes('admin') || viewer.roles.includes('accountant');
}

function isTeacherOnly(viewer: Viewer): boolean {
  return !isAdminLike(viewer) && viewer.roles.includes('teacher');
}

export async function listAssessmentSections(viewer: Viewer): Promise<{
  year: AcademicYearOption | null;
  sections: SectionOption[];
}> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return { year: null, sections: [] };

  let sections = await listSectionsForYear(schoolId, year.id, { campusId });

  if (isTeacherOnly(viewer)) {
    const allowed = new Set(await listTeacherSectionIds(viewer.userId, year.id));
    sections = sections.filter((section) => allowed.has(section.id));
  }

  return { year, sections };
}

export async function listAssessments(
  viewer: Viewer,
  options: {
    sectionId?: string;
    subjectId?: string;
    type?: AssessmentType;
    limit?: number;
  } = {}
): Promise<AssessmentListResult> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return { rows: [], total: 0 };

  const admin = createAdminClient();
  let query = admin
    .from('assessments')
    .select(
      'id, title, type, section_id, subject_id, assessment_date, total_marks, is_published, results_released_at, sections!inner(name, classes!inner(name)), subjects!inner(name, code), results:assessment_results(marks_obtained)',
      { count: 'exact' }
    )
    .eq('school_id', schoolId)
    .eq('academic_year_id', year.id);

  if (isTeacherOnly(viewer)) {
    const allowed = await listTeacherSectionIds(viewer.userId, year.id);
    const scope = options.sectionId ? [options.sectionId] : allowed;
    if (options.sectionId && !allowed.includes(options.sectionId)) {
      throw new ApiError(403, 'forbidden', 'You are not assigned to this section.');
    }
    if (scope.length === 0) return { rows: [], total: 0 };
    query = query.in('section_id', scope);
  } else if (!isAdminLike(viewer) && viewer.roles.includes('student')) {
    const { data: student } = await admin
      .from('students')
      .select('id')
      .eq('profile_id', viewer.userId)
      .maybeSingle();
    if (!student) return { rows: [], total: 0 };

    const { data: enrollments } = await admin
      .from('student_enrollments')
      .select('section_id')
      .eq('student_id', student.id)
      .eq('academic_year_id', year.id)
      .eq('status', 'active');

    const sectionIds = [...new Set((enrollments ?? []).map((enrollment) => enrollment.section_id))];
    if (sectionIds.length === 0) return { rows: [], total: 0 };
    query = query.eq('is_published', true).in('section_id', sectionIds);
  } else if (options.sectionId) {
    query = query.eq('section_id', options.sectionId);
  }

  if (options.subjectId) query = query.eq('subject_id', options.subjectId);
  if (options.type) query = query.eq('type', options.type);
  query = query
    .order('assessment_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(options.limit ?? 100);

  const { data, error, count } = await query;
  if (error) throw new Error(`Failed to list assessments: ${error.message}`);

  const rows: AssessmentListRow[] = (data ?? []).map((row) => {
    const section = row.sections as unknown as { name: string; classes: { name: string } };
    const subject = row.subjects as unknown as { name: string; code: string };
    const results = (row.results ?? []) as Array<{ marks_obtained: number | string | null }>;
    const marks = results
      .map((result) => (result.marks_obtained === null ? null : Number(result.marks_obtained)))
      .filter((value): value is number => value !== null);
    const average =
      marks.length > 0 ? marks.reduce((sum, value) => sum + value, 0) / marks.length : null;

    return {
      id: row.id,
      title: row.title,
      type: row.type as AssessmentType,
      sectionId: row.section_id,
      sectionName: section.name,
      className: section.classes.name,
      subjectId: row.subject_id,
      subjectName: subject.name,
      subjectCode: subject.code,
      assessmentDate: row.assessment_date,
      totalMarks: row.total_marks,
      isPublished: row.is_published,
      resultsReleasedAt: row.results_released_at,
      resultCount: results.length,
      averageMarks: average,
    };
  });

  return { rows, total: count ?? rows.length };
}

async function getAssessmentRowOrThrow(id: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('assessments')
    .select(
      'id, school_id, academic_year_id, section_id, subject_id, teacher_id, title, description, type, total_marks, assessment_date, is_published, results_released_at, sections!inner(id, name, class_id, classes!inner(id, name, level, school_id)), subjects!inner(id, code, name, school_id)'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to load assessment: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Assessment not found.');
  return data;
}

async function assertAssessmentAccess(
  row: Awaited<ReturnType<typeof getAssessmentRowOrThrow>>,
  viewer: Viewer
): Promise<void> {
  if (isAdminLike(viewer)) {
    const { campusId } = await getCallerScope(viewer.userId);
    if (campusId) {
      const section = await getSectionContext(row.section_id);
      if (section?.campusId && section.campusId !== campusId) {
        throw new ApiError(404, 'not_found', 'Assessment not found.');
      }
    }
    return;
  }

  if (viewer.roles.includes('teacher')) {
    await assertTeacherSectionAccess(viewer, row.section_id, row.academic_year_id);
    return;
  }

  const admin = createAdminClient();
  const { data } = await admin
    .from('student_enrollments')
    .select('id, students!inner(profile_id)')
    .eq('section_id', row.section_id)
    .eq('academic_year_id', row.academic_year_id)
    .eq('status', 'active')
    .eq('students.profile_id', viewer.userId)
    .limit(1)
    .maybeSingle();

  if (!data) throw new ApiError(403, 'forbidden', 'You cannot access this assessment.');
}

async function assertAssessmentSubjectAccess(
  viewer: Viewer,
  sectionId: string,
  subjectId: string,
  academicYearId: string
): Promise<void> {
  if (isAdminLike(viewer)) return;

  const admin = createAdminClient();
  const [{ data: assignment }, { data: homeroom }] = await Promise.all([
    admin
      .from('teacher_assignments')
      .select('id')
      .eq('teacher_id', viewer.userId)
      .eq('section_id', sectionId)
      .eq('subject_id', subjectId)
      .eq('academic_year_id', academicYearId)
      .limit(1)
      .maybeSingle(),
    admin
      .from('sections')
      .select('id')
      .eq('id', sectionId)
      .eq('class_teacher_id', viewer.userId)
      .limit(1)
      .maybeSingle(),
  ]);

  if (!assignment && !homeroom) {
    throw new ApiError(403, 'forbidden', 'You are not assigned to this subject in this section.');
  }
}

export async function getAssessmentDetail(id: string, viewer: Viewer): Promise<AssessmentDetail> {
  const row = await getAssessmentRowOrThrow(id);
  if (isTeacherOnly(viewer) || viewer.roles.includes('student')) {
    await assertAssessmentAccess(row, viewer);
  }

  const admin = createAdminClient();
  const { campusId } = await getCallerScope(viewer.userId);
  const [{ data: enrollments, error: enrollError }, { data: results, error: resultError }] =
    await Promise.all([
      admin
        .from('student_enrollments')
        .select('student_id, roll_number, students!inner(full_name, student_code, campus_id)')
        .eq('section_id', row.section_id)
        .eq('academic_year_id', row.academic_year_id)
        .eq('status', 'active')
        .order('roll_number', { ascending: true }),
      admin
        .from('assessment_results')
        .select('student_id, marks_obtained, remarks')
        .eq('assessment_id', id),
    ]);

  if (enrollError) throw new Error(`Failed to load the roster: ${enrollError.message}`);
  if (resultError) throw new Error(`Failed to load results: ${resultError.message}`);

  const visibleEnrollments = (enrollments ?? []).filter((enrollment) => {
    if (!campusId) return true;
    const student = enrollment.students as unknown as { campus_id: string | null };
    return student.campus_id === campusId;
  });

  const resultsByStudent = new Map(
    (results ?? []).map((result) => [
      result.student_id,
      {
        marks: result.marks_obtained === null ? null : Number(result.marks_obtained),
        remarks: result.remarks,
      },
    ])
  );

  const entries: AssessmentResultEntry[] = visibleEnrollments.map((enrollment) => {
    const student = enrollment.students as unknown as { full_name: string; student_code: string };
    const result = resultsByStudent.get(enrollment.student_id);
    return {
      studentId: enrollment.student_id,
      studentCode: student.student_code,
      fullName: student.full_name,
      rollNumber: enrollment.roll_number,
      marksObtained: result?.marks ?? null,
      remarks: result?.remarks ?? null,
    };
  });

  const section = row.sections as unknown as {
    id: string;
    name: string;
    class_id: string;
    classes: { id: string; name: string; level: number };
  };
  const subject = row.subjects as unknown as { id: string; code: string; name: string };

  return {
    id: row.id,
    schoolId: row.school_id,
    academicYearId: row.academic_year_id,
    section: {
      id: section.id,
      name: section.name,
      classId: section.class_id,
      className: section.classes.name,
      level: section.classes.level,
    },
    subject: { id: subject.id, code: subject.code, name: subject.name },
    teacherId: row.teacher_id,
    title: row.title,
    description: row.description,
    type: row.type as AssessmentType,
    totalMarks: row.total_marks,
    assessmentDate: row.assessment_date,
    isPublished: row.is_published,
    resultsReleasedAt: row.results_released_at,
    entries,
  };
}

export async function createAssessment(
  input: AssessmentCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const section = await getSectionContext(input.sectionId);
  if (!section) throw new ApiError(404, 'not_found', 'Section not found.');

  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  if (section.schoolId !== schoolId) {
    throw new ApiError(404, 'not_found', 'Section not found.');
  }
  if (campusId && section.campusId && section.campusId !== campusId) {
    throw new ApiError(404, 'not_found', 'Section not found.');
  }

  await assertTeacherSectionAccess(viewer, section.id, section.academicYearId);
  await assertAssessmentSubjectAccess(viewer, section.id, input.subjectId, section.academicYearId);

  const admin = createAdminClient();
  const { data: subject } = await admin
    .from('subjects')
    .select('id')
    .eq('id', input.subjectId)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (!subject) throw new ApiError(422, 'invalid_subject', 'Subject not found in this school.');

  const { data, error } = await admin
    .from('assessments')
    .insert({
      school_id: schoolId,
      academic_year_id: section.academicYearId,
      section_id: section.id,
      subject_id: input.subjectId,
      teacher_id: viewer.roles.includes('teacher') ? viewer.userId : null,
      title: input.title,
      description: input.description?.trim() ? input.description.trim() : null,
      type: input.type,
      total_marks: input.totalMarks,
      assessment_date: input.assessmentDate,
      is_published: input.isPublished,
      created_by: viewer.userId,
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(
        409,
        'duplicate_assessment',
        'An assessment with this title already exists for the section, subject and date.'
      );
    }
    throw new ApiError(500, 'create_failed', `Could not create the assessment: ${error.message}`);
  }

  return { id: data.id };
}

export async function updateAssessment(
  id: string,
  input: AssessmentUpdateInput,
  viewer: Viewer
): Promise<void> {
  const row = await getAssessmentRowOrThrow(id);
  await assertAssessmentAccess(row, viewer);

  if (row.results_released_at) {
    throw new ApiError(409, 'results_locked', 'Results have been released. Editing is locked.');
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from('assessments')
    .update({
      title: input.title,
      description: input.description?.trim() ? input.description.trim() : null,
      total_marks: input.totalMarks,
      assessment_date: input.assessmentDate,
      is_published: input.isPublished,
    })
    .eq('id', id);

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(
        409,
        'duplicate_assessment',
        'An assessment with this title already exists for the section, subject and date.'
      );
    }
    throw new ApiError(500, 'update_failed', `Could not update the assessment: ${error.message}`);
  }
}

export async function setAssessmentResultsReleased(
  id: string,
  released: boolean,
  viewer: Viewer
): Promise<void> {
  const row = await getAssessmentRowOrThrow(id);
  await assertAssessmentAccess(row, viewer);

  if (released && !row.is_published) {
    throw new ApiError(409, 'not_published', 'Publish the assessment before releasing results.');
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from('assessments')
    .update({ results_released_at: released ? new Date().toISOString() : null })
    .eq('id', id);

  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the assessment: ${error.message}`);
  }
}

export async function saveAssessmentResults(
  id: string,
  input: AssessmentResultsSaveInput,
  viewer: Viewer
): Promise<{ saved: number; cleared: number }> {
  const row = await getAssessmentRowOrThrow(id);
  await assertAssessmentAccess(row, viewer);

  if (row.results_released_at) {
    throw new ApiError(409, 'results_locked', 'Results have been released. Editing is locked.');
  }

  const studentIds = [...new Set(input.results.map((entry) => entry.studentId))];

  for (const entry of input.results) {
    if (entry.marksObtained !== null && entry.marksObtained > row.total_marks) {
      throw new ApiError(
        422,
        'invalid_marks',
        `Marks cannot exceed the total (${row.total_marks}).`
      );
    }
  }

  const admin = createAdminClient();
  const { campusId } = await getCallerScope(viewer.userId);
  const { data: enrollments, error } = await admin
    .from('student_enrollments')
    .select('student_id, students!left(campus_id)')
    .eq('section_id', row.section_id)
    .eq('academic_year_id', row.academic_year_id)
    .eq('status', 'active')
    .in('student_id', studentIds);

  if (error) throw new Error(`Failed to verify the roster: ${error.message}`);

  const enrolledRows = (enrollments ?? []).filter((enrollment) => {
    if (!campusId) return true;
    const student = enrollment.students as unknown as { campus_id: string | null } | null;
    return student?.campus_id === campusId;
  });

  const enrolled = new Set(enrolledRows.map((enrollment) => enrollment.student_id));
  const invalid = studentIds.filter((studentId) => !enrolled.has(studentId));
  if (invalid.length > 0) {
    throw new ApiError(
      422,
      'invalid_entries',
      'Some students are not actively enrolled in this section.'
    );
  }

  let saved = 0;
  let cleared = 0;

  for (const entry of input.results) {
    const remarks = entry.remarks?.trim() ? entry.remarks.trim() : null;

    if (entry.marksObtained === null) {
      const { error: deleteError } = await admin
        .from('assessment_results')
        .delete()
        .eq('assessment_id', id)
        .eq('student_id', entry.studentId);
      if (deleteError) {
        throw new ApiError(500, 'save_failed', `Could not clear a result: ${deleteError.message}`);
      }
      cleared += 1;
      continue;
    }

    const { error: upsertError } = await admin.from('assessment_results').upsert(
      {
        school_id: row.school_id,
        assessment_id: id,
        student_id: entry.studentId,
        marks_obtained: entry.marksObtained,
        remarks,
        graded_by: viewer.userId,
      },
      { onConflict: 'assessment_id,student_id' }
    );

    if (upsertError) {
      throw new ApiError(500, 'save_failed', `Could not save results: ${upsertError.message}`);
    }
    saved += 1;
  }

  return { saved, cleared };
}

export async function listLearningResources(
  viewer: Viewer,
  options: { classId?: string; subjectId?: string; search?: string } = {}
): Promise<LearningResourceRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return [];

  const admin = createAdminClient();
  let query = admin
    .from('learning_resources')
    .select(
      'id, class_id, subject_id, title, description, file_path, file_name, file_size, mime_type, is_published, uploaded_by, created_at, classes(name), subjects(name, code), uploader:profiles!learning_resources_uploaded_by_fkey(full_name)'
    )
    .eq('school_id', schoolId)
    .eq('academic_year_id', year.id);

  if (viewer.roles.includes('student') && !isAdminLike(viewer) && !isTeacherOnly(viewer)) {
    const { data: student } = await admin
      .from('students')
      .select('id')
      .eq('profile_id', viewer.userId)
      .maybeSingle();
    if (!student) return [];

    const { data: enrollments } = await admin
      .from('student_enrollments')
      .select('class_id')
      .eq('student_id', student.id)
      .eq('academic_year_id', year.id)
      .eq('status', 'active');

    const classIds = [...new Set((enrollments ?? []).map((enrollment) => enrollment.class_id))];
    query = query
      .eq('is_published', true)
      .or(
        classIds.length > 0
          ? `class_id.is.null,class_id.in.(${classIds.join(',')})`
          : 'class_id.is.null'
      );
  }

  if (options.classId) query = query.eq('class_id', options.classId);
  if (options.subjectId) query = query.eq('subject_id', options.subjectId);
  if (options.search) query = query.ilike('title', `%${options.search}%`);
  query = query.order('created_at', { ascending: false }).limit(200);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to list learning resources: ${error.message}`);

  return (data ?? []).map((row) => {
    const cls = row.classes as unknown as { name: string } | null;
    const subject = row.subjects as unknown as { name: string } | null;
    const uploader = row.uploader as unknown as { full_name: string } | null;
    return {
      id: row.id,
      classId: row.class_id,
      className: cls?.name ?? null,
      subjectId: row.subject_id,
      subjectName: subject?.name ?? null,
      title: row.title,
      description: row.description,
      filePath: row.file_path,
      fileName: row.file_name,
      fileSize: Number(row.file_size),
      mimeType: row.mime_type,
      isPublished: row.is_published,
      uploadedBy: row.uploaded_by,
      uploaderName: uploader?.full_name ?? null,
      createdAt: row.created_at,
    };
  });
}

async function getResourceRowOrThrow(id: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('learning_resources')
    .select(
      'id, school_id, academic_year_id, class_id, subject_id, title, description, file_path, file_name, file_size, mime_type, is_published, uploaded_by, created_at'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to load the resource: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Resource not found.');
  return data;
}

export async function assertTeacherClassAccess(
  viewer: Viewer,
  classId: string,
  academicYearId: string
): Promise<void> {
  if (isAdminLike(viewer)) return;

  const admin = createAdminClient();
  const [{ data: assignment }, { data: homeroom }] = await Promise.all([
    admin
      .from('teacher_assignments')
      .select('id, sections!inner(class_id)')
      .eq('teacher_id', viewer.userId)
      .eq('academic_year_id', academicYearId)
      .eq('sections.class_id', classId)
      .limit(1)
      .maybeSingle(),
    admin
      .from('sections')
      .select('id')
      .eq('class_id', classId)
      .eq('academic_year_id', academicYearId)
      .eq('class_teacher_id', viewer.userId)
      .limit(1)
      .maybeSingle(),
  ]);

  if (!assignment && !homeroom) {
    throw new ApiError(403, 'forbidden', 'You are not assigned to this class.');
  }
}

async function assertResourceAccess(
  row: Awaited<ReturnType<typeof getResourceRowOrThrow>>,
  viewer: Viewer
): Promise<void> {
  if (isAdminLike(viewer)) return;

  if (viewer.roles.includes('teacher')) {
    if (row.uploaded_by === viewer.userId) return;
    if (row.class_id) {
      await assertTeacherClassAccess(viewer, row.class_id, row.academic_year_id);
      return;
    }
    throw new ApiError(403, 'forbidden', 'You cannot manage this resource.');
  }

  if (viewer.roles.includes('student')) {
    if (!row.is_published) {
      throw new ApiError(404, 'not_found', 'Resource not found.');
    }
    if (!row.class_id) return;

    const admin = createAdminClient();
    const { data } = await admin
      .from('student_enrollments')
      .select('id, students!inner(profile_id)')
      .eq('class_id', row.class_id)
      .eq('academic_year_id', row.academic_year_id)
      .eq('status', 'active')
      .eq('students.profile_id', viewer.userId)
      .limit(1)
      .maybeSingle();
    if (!data) throw new ApiError(404, 'not_found', 'Resource not found.');
    return;
  }

  throw new ApiError(403, 'forbidden', 'You cannot access this resource.');
}

export async function getLearningResourceForViewer(
  id: string,
  viewer: Viewer
): Promise<LearningResourceRow & { academicYearId: string }> {
  const row = await getResourceRowOrThrow(id);
  await assertResourceAccess(row, viewer);

  const admin = createAdminClient();
  const [{ data: cls }, { data: subject }, { data: uploader }] = await Promise.all([
    row.class_id
      ? admin.from('classes').select('name').eq('id', row.class_id).maybeSingle()
      : Promise.resolve({ data: null }),
    row.subject_id
      ? admin.from('subjects').select('name').eq('id', row.subject_id).maybeSingle()
      : Promise.resolve({ data: null }),
    row.uploaded_by
      ? admin.from('profiles').select('full_name').eq('id', row.uploaded_by).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    id: row.id,
    academicYearId: row.academic_year_id,
    classId: row.class_id,
    className: cls?.name ?? null,
    subjectId: row.subject_id,
    subjectName: subject?.name ?? null,
    title: row.title,
    description: row.description,
    filePath: row.file_path,
    fileName: row.file_name,
    fileSize: Number(row.file_size),
    mimeType: row.mime_type,
    isPublished: row.is_published,
    uploadedBy: row.uploaded_by,
    uploaderName: uploader?.full_name ?? null,
    createdAt: row.created_at,
  };
}

export async function createLearningResource(
  input: LearningResourceCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) throw new ApiError(422, 'no_academic_year', 'No active academic year.');

  const admin = createAdminClient();
  const classId = input.classId ? input.classId : null;

  if (classId) {
    const { data: cls } = await admin
      .from('classes')
      .select('id')
      .eq('id', classId)
      .eq('school_id', schoolId)
      .maybeSingle();
    if (!cls) throw new ApiError(422, 'invalid_class', 'Class not found in this school.');
  }

  if (viewer.roles.includes('teacher') && !isAdminLike(viewer)) {
    if (!classId) {
      throw new ApiError(403, 'forbidden', 'Choose a class for the resource.');
    }
    await assertTeacherClassAccess(viewer, classId, year.id);
  }

  let subjectId: string | null = null;
  if (input.subjectId) {
    const { data: subject } = await admin
      .from('subjects')
      .select('id')
      .eq('id', input.subjectId)
      .eq('school_id', schoolId)
      .maybeSingle();
    if (!subject) throw new ApiError(422, 'invalid_subject', 'Subject not found in this school.');
    subjectId = input.subjectId;
  }

  const { data, error } = await admin
    .from('learning_resources')
    .insert({
      school_id: schoolId,
      academic_year_id: year.id,
      class_id: classId,
      subject_id: subjectId,
      title: input.title,
      description: input.description?.trim() ? input.description.trim() : null,
      file_path: input.filePath,
      file_name: input.fileName,
      file_size: input.fileSize,
      mime_type: input.mimeType || null,
      is_published: input.isPublished,
      uploaded_by: viewer.userId,
    })
    .select('id')
    .single();

  if (error) {
    throw new ApiError(500, 'create_failed', `Could not save the resource: ${error.message}`);
  }

  return { id: data.id };
}

export async function updateLearningResource(
  id: string,
  input: LearningResourceUpdateInput,
  viewer: Viewer
): Promise<void> {
  const row = await getResourceRowOrThrow(id);
  await assertResourceAccess(row, viewer);

  const admin = createAdminClient();
  let subjectId: string | null = null;
  if (input.subjectId) {
    const { data: subject } = await admin
      .from('subjects')
      .select('id')
      .eq('id', input.subjectId)
      .eq('school_id', row.school_id)
      .maybeSingle();
    if (!subject) throw new ApiError(422, 'invalid_subject', 'Subject not found in this school.');
    subjectId = input.subjectId;
  }

  const { error } = await admin
    .from('learning_resources')
    .update({
      title: input.title,
      description: input.description?.trim() ? input.description.trim() : null,
      subject_id: subjectId,
      is_published: input.isPublished,
    })
    .eq('id', id);

  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the resource: ${error.message}`);
  }
}

export async function deleteLearningResource(id: string, viewer: Viewer): Promise<void> {
  const row = await getResourceRowOrThrow(id);
  await assertResourceAccess(row, viewer);

  const admin = createAdminClient();
  await admin.storage.from('learning-resources').remove([row.file_path]);

  const { error } = await admin.from('learning_resources').delete().eq('id', id);
  if (error) {
    throw new ApiError(500, 'delete_failed', `Could not delete the resource: ${error.message}`);
  }
}
