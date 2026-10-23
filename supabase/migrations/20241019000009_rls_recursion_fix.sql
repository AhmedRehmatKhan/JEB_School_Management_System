-- JEB OS Database Schema - Phase 1: RLS recursion fix
--
-- Cross-referencing policies between students / student_enrollments /
-- student_attendance / profiles caused Postgres to abort queries with
-- "infinite recursion detected in policy" (students -> enrollments -> students).
-- Relationship checks are now delegated to SECURITY DEFINER helpers in the
-- private schema, which bypass RLS inside the function body - the standard
-- Supabase pattern (see private.auth_school_id, private.has_permission, ...).

-- ============================================
-- NEW HELPERS
-- ============================================

-- Does this student belong to this school?
CREATE OR REPLACE FUNCTION private.student_belongs_to_school(
  p_student_id uuid,
  p_school_id uuid
)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = p_student_id AND s.school_id = p_school_id
  );
$$;

-- Does this teacher teach (subject assignment) or lead (class teacher) this student?
CREATE OR REPLACE FUNCTION private.teacher_teaches_student(
  p_teacher_id uuid,
  p_student_id uuid
)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.student_enrollments se
    JOIN public.sections sec ON sec.id = se.section_id
    WHERE se.student_id = p_student_id
      AND se.status = 'active'
      AND (
        sec.class_teacher_id = p_teacher_id
        OR EXISTS (
          SELECT 1 FROM public.teacher_assignments ta
          WHERE ta.teacher_id = p_teacher_id
            AND ta.section_id = se.section_id
        )
      )
  );
$$;

-- Does this teacher teach the student behind this profile?
CREATE OR REPLACE FUNCTION private.teacher_teaches_profile(
  p_teacher_id uuid,
  p_profile_id uuid
)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.profile_id = p_profile_id
      AND private.teacher_teaches_student(p_teacher_id, s.id)
  );
$$;

GRANT EXECUTE ON FUNCTION private.student_belongs_to_school(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.teacher_teaches_student(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.teacher_teaches_profile(uuid, uuid) TO authenticated;

-- ============================================
-- STUDENTS
-- ============================================

DROP POLICY IF EXISTS "students_read_assigned" ON students;
CREATE POLICY "students_read_assigned" ON students
  FOR SELECT TO authenticated
  USING (
    private.is_teacher()
    AND private.teacher_teaches_student((SELECT auth.uid()), students.id)
  );

-- ============================================
-- STUDENT_ENROLLMENTS
-- ============================================

DROP POLICY IF EXISTS "enrollments_select_self" ON student_enrollments;
CREATE POLICY "enrollments_select_self" ON student_enrollments
  FOR SELECT TO authenticated
  USING (student_id = private.current_student_id());

DROP POLICY IF EXISTS "enrollments_read_staff" ON student_enrollments;
CREATE POLICY "enrollments_read_staff" ON student_enrollments
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND private.student_belongs_to_school(student_enrollments.student_id, private.auth_school_id())
  );

-- ============================================
-- PROFILES
-- ============================================

DROP POLICY IF EXISTS "profiles_read_students_teacher" ON profiles;
CREATE POLICY "profiles_read_students_teacher" ON profiles
  FOR SELECT TO authenticated
  USING (
    private.is_teacher()
    AND private.teacher_teaches_profile((SELECT auth.uid()), profiles.id)
  );

-- ============================================
-- STUDENT_ATTENDANCE
-- ============================================

DROP POLICY IF EXISTS "attendance_select_self" ON student_attendance;
CREATE POLICY "attendance_select_self" ON student_attendance
  FOR SELECT TO authenticated
  USING (student_id = private.current_student_id());

DROP POLICY IF EXISTS "attendance_teacher_write" ON student_attendance;
CREATE POLICY "attendance_teacher_write" ON student_attendance
  FOR ALL TO authenticated
  USING (
    private.has_permission('attendance.student.record')
    AND private.teacher_teaches_student((SELECT auth.uid()), student_attendance.student_id)
  )
  WITH CHECK (
    private.has_permission('attendance.student.record')
    AND private.teacher_teaches_student((SELECT auth.uid()), student_attendance.student_id)
  );

DROP POLICY IF EXISTS "attendance_admin_read" ON student_attendance;
CREATE POLICY "attendance_admin_read" ON student_attendance
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND private.student_belongs_to_school(student_attendance.student_id, private.auth_school_id())
  );
