import 'server-only';

import { createAdminClient } from '@/lib/supabase/admin';
import { ApiError } from '@/lib/api/errors';

export interface AcademicYearOption {
  id: string;
  name: string;
}

export interface ClassOption {
  id: string;
  name: string;
  level: number;
}

export interface SectionOption {
  id: string;
  name: string;
  classId: string;
  className: string;
  level: number;
  campusId: string | null;
}

export interface SectionContext extends SectionOption {
  schoolId: string;
  academicYearId: string;
  academicYearName: string;
}

export interface SubjectOption {
  id: string;
  code: string;
  name: string;
}

export async function getSchoolIdForUser(userId: string): Promise<string> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('profiles')
    .select('school_id')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    throw new ApiError(500, 'internal_error', 'Could not resolve your school.');
  }
  return data.school_id;
}

export interface CallerScope {
  schoolId: string;
  campusId: string | null;
}

export async function getCallerScope(userId: string): Promise<CallerScope> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('profiles')
    .select('school_id, campus_id')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    throw new ApiError(500, 'internal_error', 'Could not resolve your school.');
  }
  return { schoolId: data.school_id, campusId: data.campus_id };
}

export async function listStudentIdsForCampus(
  schoolId: string,
  campusId: string
): Promise<string[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('students')
    .select('id')
    .eq('school_id', schoolId)
    .eq('campus_id', campusId);

  if (error) {
    throw new ApiError(500, 'internal_error', 'Could not resolve your campus students.');
  }
  return (data ?? []).map((row) => row.id);
}

export async function listUserIdsForCampus(schoolId: string, campusId: string): Promise<string[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('profiles')
    .select('id')
    .eq('school_id', schoolId)
    .eq('campus_id', campusId);

  if (error) {
    throw new ApiError(500, 'internal_error', 'Could not resolve your campus staff.');
  }
  return (data ?? []).map((row) => row.id);
}

export async function getCurrentAcademicYear(schoolId: string): Promise<AcademicYearOption | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from('academic_years')
    .select('id, name')
    .eq('school_id', schoolId)
    .eq('is_current', true)
    .maybeSingle();

  return data ?? null;
}

export async function listClasses(schoolId: string): Promise<ClassOption[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('classes')
    .select('id, name, level')
    .eq('school_id', schoolId)
    .order('level', { ascending: true });

  if (error) throw new Error(`Failed to list classes: ${error.message}`);
  return data ?? [];
}

export async function listSectionsForYear(
  schoolId: string,
  academicYearId: string,
  options?: { campusId?: string | null }
): Promise<SectionOption[]> {
  const admin = createAdminClient();
  let query = admin
    .from('sections')
    .select('id, name, class_id, campus_id, classes!inner(id, name, level, school_id)')
    .eq('academic_year_id', academicYearId)
    .eq('classes.school_id', schoolId)
    .order('name', { ascending: true });
  if (options?.campusId) {
    query = query.or(`campus_id.is.null,campus_id.eq.${options.campusId}`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to list sections: ${error.message}`);

  return (data ?? []).map((row) => {
    const cls = row.classes as unknown as { id: string; name: string; level: number };
    return {
      id: row.id,
      name: row.name,
      classId: cls.id,
      className: cls.name,
      level: cls.level,
      campusId: row.campus_id,
    };
  });
}

export async function getSectionContext(sectionId: string): Promise<SectionContext | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('sections')
    .select(
      'id, name, class_id, campus_id, academic_year_id, classes!inner(id, name, level, school_id), academic_years!inner(id, name)'
    )
    .eq('id', sectionId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load section: ${error.message}`);
  if (!data) return null;

  const cls = data.classes as unknown as {
    id: string;
    name: string;
    level: number;
    school_id: string;
  };
  const year = data.academic_years as unknown as { id: string; name: string };

  return {
    id: data.id,
    name: data.name,
    classId: cls.id,
    className: cls.name,
    level: cls.level,
    campusId: data.campus_id,
    schoolId: cls.school_id,
    academicYearId: year.id,
    academicYearName: year.name,
  };
}

export async function isTeacherOfSection(
  teacherId: string,
  sectionId: string,
  academicYearId: string
): Promise<boolean> {
  const admin = createAdminClient();

  const [{ data: assignment }, { data: homeroom }] = await Promise.all([
    admin
      .from('teacher_assignments')
      .select('id')
      .eq('teacher_id', teacherId)
      .eq('section_id', sectionId)
      .eq('academic_year_id', academicYearId)
      .limit(1)
      .maybeSingle(),
    admin
      .from('sections')
      .select('id')
      .eq('id', sectionId)
      .eq('academic_year_id', academicYearId)
      .eq('class_teacher_id', teacherId)
      .limit(1)
      .maybeSingle(),
  ]);

  return Boolean(assignment || homeroom);
}

export async function listSubjects(schoolId: string): Promise<SubjectOption[]> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from('subjects')
    .select('id, code, name')
    .eq('school_id', schoolId)
    .eq('is_active', true)
    .order('name', { ascending: true });

  if (error) throw new Error(`Failed to list subjects: ${error.message}`);
  return data ?? [];
}

export async function listTeacherSectionIds(
  teacherId: string,
  academicYearId: string
): Promise<string[]> {
  const admin = createAdminClient();

  const [{ data: assignments, error }, { data: homerooms }] = await Promise.all([
    admin
      .from('teacher_assignments')
      .select('section_id')
      .eq('teacher_id', teacherId)
      .eq('academic_year_id', academicYearId),
    admin
      .from('sections')
      .select('id')
      .eq('class_teacher_id', teacherId)
      .eq('academic_year_id', academicYearId),
  ]);

  if (error) throw new Error(`Failed to load teacher assignments: ${error.message}`);

  return [
    ...new Set([
      ...(assignments ?? []).map((row) => row.section_id),
      ...(homerooms ?? []).map((row) => row.id),
    ]),
  ];
}
