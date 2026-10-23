import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';
import type {
  AcademicClassCreateInput,
  AcademicClassUpdateInput,
  SectionCreateInput,
  SectionUpdateInput,
  SubjectCreateInput,
  SubjectUpdateInput,
} from '@jeb/shared/schemas';
import { getCurrentAcademicYear, getCallerScope, getSchoolIdForUser } from './reference';
import type { Viewer } from './students';

export interface AcademicClassRow {
  id: string;
  name: string;
  level: number;
  sectionCount: number;
  studentCount: number;
}

export interface AcademicSectionRow {
  id: string;
  name: string;
  classId: string;
  className: string;
  level: number;
  campusId: string | null;
  capacity: number;
  classTeacherId: string | null;
  classTeacherName: string | null;
  studentCount: number;
}

export interface AcademicSubjectRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
}

export interface TeacherOption {
  id: string;
  fullName: string;
  username: string;
}

export async function listAcademicClasses(viewer: Viewer): Promise<AcademicClassRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return [];

  const admin = createAdminClient();
  const [{ data: classes, error }, { data: sections }, { data: enrollments }] = await Promise.all([
    admin.from('classes').select('id, name, level').eq('school_id', schoolId).order('level'),
    admin.from('sections').select('id, class_id').eq('academic_year_id', year.id),
    admin
      .from('student_enrollments')
      .select('class_id')
      .eq('academic_year_id', year.id)
      .eq('status', 'active'),
  ]);
  if (error) throw new Error(`Failed to load classes: ${error.message}`);

  const sectionCounts = new Map<string, number>();
  for (const section of sections ?? []) {
    sectionCounts.set(section.class_id, (sectionCounts.get(section.class_id) ?? 0) + 1);
  }
  const studentCounts = new Map<string, number>();
  for (const enrollment of enrollments ?? []) {
    studentCounts.set(enrollment.class_id, (studentCounts.get(enrollment.class_id) ?? 0) + 1);
  }

  return (classes ?? []).map((cls) => ({
    id: cls.id,
    name: cls.name,
    level: cls.level,
    sectionCount: sectionCounts.get(cls.id) ?? 0,
    studentCount: studentCounts.get(cls.id) ?? 0,
  }));
}

export async function listAcademicSections(viewer: Viewer): Promise<AcademicSectionRow[]> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) return [];

  const admin = createAdminClient();
  let sectionQuery = admin
    .from('sections')
    .select(
      'id, name, capacity, class_id, campus_id, class_teacher_id, classes!inner(name, level, school_id), teacher:profiles!sections_class_teacher_id_fkey(full_name)'
    )
    .eq('academic_year_id', year.id)
    .eq('classes.school_id', schoolId)
    .order('name');
  if (campusId) {
    sectionQuery = sectionQuery.or(`campus_id.is.null,campus_id.eq.${campusId}`);
  }

  const [{ data: sections, error }, { data: enrollments }] = await Promise.all([
    sectionQuery,
    admin
      .from('student_enrollments')
      .select('section_id')
      .eq('academic_year_id', year.id)
      .eq('status', 'active'),
  ]);
  if (error) throw new Error(`Failed to load sections: ${error.message}`);

  const counts = new Map<string, number>();
  for (const enrollment of enrollments ?? []) {
    counts.set(enrollment.section_id, (counts.get(enrollment.section_id) ?? 0) + 1);
  }

  return (sections ?? [])
    .map((section) => {
      const cls = section.classes as unknown as { name: string; level: number };
      const teacher = section.teacher as unknown as { full_name: string } | null;
      return {
        id: section.id,
        name: section.name,
        classId: section.class_id,
        className: cls.name,
        level: cls.level,
        campusId: section.campus_id,
        capacity: section.capacity,
        classTeacherId: section.class_teacher_id,
        classTeacherName: teacher?.full_name ?? null,
        studentCount: counts.get(section.id) ?? 0,
      };
    })
    .sort((a, b) => a.level - b.level || a.className.localeCompare(b.className));
}

export async function listAcademicSubjects(viewer: Viewer): Promise<AcademicSubjectRow[]> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('subjects')
    .select('id, code, name, description, is_active')
    .eq('school_id', schoolId)
    .order('name');
  if (error) throw new Error(`Failed to load subjects: ${error.message}`);

  return (data ?? []).map((subject) => ({
    id: subject.id,
    code: subject.code,
    name: subject.name,
    description: subject.description,
    isActive: subject.is_active,
  }));
}

export async function listTeachers(viewer: Viewer): Promise<TeacherOption[]> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const admin = createAdminClient();

  const { data: roleRows, error: roleError } = await admin
    .from('user_roles')
    .select('user_id')
    .eq('role', 'teacher');
  if (roleError) throw new Error(`Failed to load teachers: ${roleError.message}`);

  const ids = [...new Set((roleRows ?? []).map((row) => row.user_id))];
  if (ids.length === 0) return [];

  let query = admin
    .from('profiles')
    .select('id, full_name, username')
    .eq('school_id', schoolId)
    .in('id', ids)
    .order('full_name');
  if (campusId) {
    query = query.eq('campus_id', campusId);
  }
  const { data: profiles, error } = await query;
  if (error) throw new Error(`Failed to load teacher profiles: ${error.message}`);

  return (profiles ?? []).map((profile) => ({
    id: profile.id,
    fullName: profile.full_name,
    username: profile.username,
  }));
}

async function assertClassInSchool(classId: string, schoolId: string): Promise<void> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('classes')
    .select('id')
    .eq('id', classId)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (!data) throw new ApiError(422, 'invalid_class', 'Class not found in this school.');
}

async function validateTeacher(classTeacherId: string | null): Promise<void> {
  if (!classTeacherId) return;
  const admin = createAdminClient();
  const { data: roleRow } = await admin
    .from('user_roles')
    .select('user_id')
    .eq('user_id', classTeacherId)
    .eq('role', 'teacher')
    .maybeSingle();
  if (!roleRow) {
    throw new ApiError(422, 'invalid_teacher', 'Choose a user with the teacher role.');
  }
}

export async function createAcademicClass(
  input: AcademicClassCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('classes')
    .insert({ school_id: schoolId, name: input.name, level: input.level })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'duplicate_class', 'A class with this level already exists.');
    }
    throw new ApiError(500, 'create_failed', `Could not create the class: ${error.message}`);
  }
  return { id: data.id };
}

export async function updateAcademicClass(
  id: string,
  input: AcademicClassUpdateInput,
  viewer: Viewer
): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  await assertClassInSchool(id, schoolId);

  const admin = createAdminClient();
  const { error } = await admin.from('classes').update({ name: input.name }).eq('id', id);
  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the class: ${error.message}`);
  }
}

async function getSectionOrThrow(id: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('sections')
    .select(
      'id, class_id, campus_id, academic_year_id, name, capacity, class_teacher_id, classes!inner(school_id)'
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`Failed to load the section: ${error.message}`);
  if (!data) throw new ApiError(404, 'not_found', 'Section not found.');
  return data;
}

/** Resolve the campus to stamp on a section: campus users are forced onto their own
 *  campus; heads may pick any campus or leave it shared (null). */
async function resolveCampusAssignment(
  requested: string | undefined,
  schoolId: string,
  callerCampusId: string | null
): Promise<string | null> {
  if (callerCampusId) return callerCampusId;
  const desired = requested && requested !== '' ? requested : null;
  if (!desired) return null;

  const admin = createAdminClient();
  const { data: campus } = await admin
    .from('campuses')
    .select('id')
    .eq('id', desired)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (!campus) {
    throw new ApiError(422, 'invalid_campus', 'That campus is not part of your school.');
  }
  return desired;
}

export async function createAcademicSection(
  input: SectionCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const year = await getCurrentAcademicYear(schoolId);
  if (!year) throw new ApiError(422, 'no_academic_year', 'No active academic year.');

  await assertClassInSchool(input.classId, schoolId);
  const classTeacherId = input.classTeacherId ? input.classTeacherId : null;
  await validateTeacher(classTeacherId);
  const sectionCampusId = await resolveCampusAssignment(input.campusId, schoolId, campusId);

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('sections')
    .insert({
      campus_id: sectionCampusId,
      class_id: input.classId,
      academic_year_id: year.id,
      name: input.name,
      capacity: input.capacity,
      class_teacher_id: classTeacherId,
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(
        409,
        'duplicate_section',
        'This class already has a section with that name.'
      );
    }
    throw new ApiError(500, 'create_failed', `Could not create the section: ${error.message}`);
  }
  return { id: data.id };
}

export async function updateAcademicSection(
  id: string,
  input: SectionUpdateInput,
  viewer: Viewer
): Promise<void> {
  const { schoolId, campusId } = await getCallerScope(viewer.userId);
  const section = await getSectionOrThrow(id);
  const cls = section.classes as unknown as { school_id: string };
  if (cls.school_id !== schoolId) {
    throw new ApiError(404, 'not_found', 'Section not found.');
  }
  if (campusId && section.campus_id && section.campus_id !== campusId) {
    throw new ApiError(404, 'not_found', 'Section not found.');
  }

  const classTeacherId = input.classTeacherId ? input.classTeacherId : null;
  await validateTeacher(classTeacherId);
  const sectionCampusId = await resolveCampusAssignment(input.campusId, schoolId, campusId);

  const admin = createAdminClient();
  const { error } = await admin
    .from('sections')
    .update({
      campus_id: sectionCampusId,
      name: input.name,
      capacity: input.capacity,
      class_teacher_id: classTeacherId,
    })
    .eq('id', id);
  if (error) {
    if (error.code === '23505') {
      throw new ApiError(
        409,
        'duplicate_section',
        'This class already has a section with that name.'
      );
    }
    throw new ApiError(500, 'update_failed', `Could not update the section: ${error.message}`);
  }
}

export async function createAcademicSubject(
  input: SubjectCreateInput,
  viewer: Viewer
): Promise<{ id: string }> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('subjects')
    .insert({
      school_id: schoolId,
      code: input.code,
      name: input.name,
      description: input.description?.trim() ? input.description.trim() : null,
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'duplicate_subject', 'A subject with this code already exists.');
    }
    throw new ApiError(500, 'create_failed', `Could not create the subject: ${error.message}`);
  }
  return { id: data.id };
}

export async function updateAcademicSubject(
  id: string,
  input: SubjectUpdateInput,
  viewer: Viewer
): Promise<void> {
  const schoolId = await getSchoolIdForUser(viewer.userId);
  const admin = createAdminClient();
  const { data } = await admin
    .from('subjects')
    .select('id')
    .eq('id', id)
    .eq('school_id', schoolId)
    .maybeSingle();
  if (!data) throw new ApiError(404, 'not_found', 'Subject not found.');

  const { error } = await admin
    .from('subjects')
    .update({
      name: input.name,
      description: input.description?.trim() ? input.description.trim() : null,
      is_active: input.isActive,
    })
    .eq('id', id);
  if (error) {
    throw new ApiError(500, 'update_failed', `Could not update the subject: ${error.message}`);
  }
}
