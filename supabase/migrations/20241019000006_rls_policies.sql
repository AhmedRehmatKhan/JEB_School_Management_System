-- JEB OS Database Schema - Phase 1: RLS Policies (Part 2)

-- Enable RLS on all tables
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_permission_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timetables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_attendance ENABLE ROW LEVEL SECURITY;

-- ============================================
-- SCHOOLS & CAMPUSES
-- ============================================

-- Schools: authenticated users in same school can read; admin writes
CREATE POLICY "schools_select_own_school" ON schools
  FOR SELECT TO authenticated
  USING (id = private.auth_school_id());

CREATE POLICY "schools_admin_write" ON schools
  FOR ALL TO authenticated
  USING (private.has_permission('school.manage'))
  WITH CHECK (private.has_permission('school.manage'));

-- Campuses: authenticated users in same school can read; admin writes
CREATE POLICY "campuses_select_own_school" ON campuses
  FOR SELECT TO authenticated
  USING (school_id = private.auth_school_id());

CREATE POLICY "campuses_admin_write" ON campuses
  FOR ALL TO authenticated
  USING (private.has_permission('school.manage'))
  WITH CHECK (private.has_permission('school.manage'));

-- ============================================
-- PROFILES
-- ============================================
-- Scoping rule: school-wide reads are granted ONLY to the school management
-- roles (admin, accountant) through private.is_admin()/private.is_accountant().
-- Module permissions (students.read, attendance.student.read, ...) are feature
-- flags for the app layer and are intentionally NOT used for broad row scope,
-- because teacher/student roles hold several of them.

-- Self read
CREATE POLICY "profiles_select_self" ON profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()));

-- Admin/Accountant can read all in school
CREATE POLICY "profiles_read_staff" ON profiles
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
  );

-- Teachers can read profiles of students in their assigned sections
CREATE POLICY "profiles_read_students_teacher" ON profiles
  FOR SELECT TO authenticated
  USING (
    private.is_teacher()
    AND EXISTS (
      SELECT 1 FROM students s
      JOIN student_enrollments se ON se.student_id = s.id
      JOIN teacher_assignments ta ON ta.section_id = se.section_id
      WHERE s.profile_id = profiles.id
        AND ta.teacher_id = (SELECT auth.uid())
        AND se.status = 'active'
    )
  );

-- Self update (limited fields via RPC, not direct)
-- No direct UPDATE policy - use RPC

-- Admin can manage all profiles in school
CREATE POLICY "profiles_insert" ON profiles
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission('users.create') AND school_id = private.auth_school_id());

CREATE POLICY "profiles_update" ON profiles
  FOR UPDATE TO authenticated
  USING (private.has_permission('users.update') AND school_id = private.auth_school_id())
  WITH CHECK (private.has_permission('users.update') AND school_id = private.auth_school_id());

CREATE POLICY "profiles_delete" ON profiles
  FOR DELETE TO authenticated
  USING (private.has_permission('users.delete') AND school_id = private.auth_school_id());

-- ============================================
-- USER_ROLES
-- ============================================

-- Self read
CREATE POLICY "user_roles_select_self" ON user_roles
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Admin read all
CREATE POLICY "user_roles_admin_read" ON user_roles
  FOR SELECT TO authenticated
  USING (private.has_permission('users.manage_roles'));

-- Admin write
CREATE POLICY "user_roles_admin_write" ON user_roles
  FOR ALL TO authenticated
  USING (private.has_permission('users.manage_roles'))
  WITH CHECK (private.has_permission('users.manage_roles'));

-- ============================================
-- PERMISSIONS & ROLE_PERMISSIONS (read-only for authenticated)
-- ============================================

CREATE POLICY "permissions_read" ON permissions
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "role_permissions_read" ON role_permissions
  FOR SELECT TO authenticated USING (true);

-- User permission overrides: self read + admin manage
CREATE POLICY "overrides_select_self" ON user_permission_overrides
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "overrides_admin" ON user_permission_overrides
  FOR ALL TO authenticated
  USING (private.has_permission('users.manage_roles'))
  WITH CHECK (private.has_permission('users.manage_roles'));

-- ============================================
-- AUDIT_LOGS (admin read only, no client writes)
-- ============================================

CREATE POLICY "audit_logs_admin_read" ON audit_logs
  FOR SELECT TO authenticated
  USING (private.has_permission('audit.read'));

-- No INSERT/UPDATE/DELETE policies for clients

-- ============================================
-- SCHOOL_SETTINGS
-- ============================================

CREATE POLICY "school_settings_read" ON school_settings
  FOR SELECT TO authenticated
  USING (school_id = private.auth_school_id());

CREATE POLICY "school_settings_admin_write" ON school_settings
  FOR ALL TO authenticated
  USING (private.has_permission('settings.manage'))
  WITH CHECK (private.has_permission('settings.manage'));

-- ============================================
-- ACADEMIC STRUCTURE
-- ============================================

-- Academic Years: read for authenticated in school, write for admin
CREATE POLICY "academic_years_select" ON academic_years
  FOR SELECT TO authenticated
  USING (school_id = private.auth_school_id());

CREATE POLICY "academic_years_admin_write" ON academic_years
  FOR ALL TO authenticated
  USING (private.has_permission('academics.manage'))
  WITH CHECK (private.has_permission('academics.manage'));

-- Terms
CREATE POLICY "terms_select" ON terms
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM academic_years ay
      WHERE ay.id = terms.academic_year_id
        AND ay.school_id = private.auth_school_id()
    )
  );

CREATE POLICY "terms_admin_write" ON terms
  FOR ALL TO authenticated
  USING (private.has_permission('academics.manage'))
  WITH CHECK (private.has_permission('academics.manage'));

-- Classes
CREATE POLICY "classes_select" ON classes
  FOR SELECT TO authenticated
  USING (school_id = private.auth_school_id());

CREATE POLICY "classes_admin_write" ON classes
  FOR ALL TO authenticated
  USING (private.has_permission('academics.manage'))
  WITH CHECK (private.has_permission('academics.manage'));

-- Sections
CREATE POLICY "sections_select" ON sections
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM classes c
      WHERE c.id = sections.class_id
        AND c.school_id = private.auth_school_id()
    )
  );

CREATE POLICY "sections_admin_write" ON sections
  FOR ALL TO authenticated
  USING (private.has_permission('academics.manage'))
  WITH CHECK (private.has_permission('academics.manage'));

-- Subjects
CREATE POLICY "subjects_select" ON subjects
  FOR SELECT TO authenticated
  USING (school_id = private.auth_school_id());

CREATE POLICY "subjects_admin_write" ON subjects
  FOR ALL TO authenticated
  USING (private.has_permission('academics.manage'))
  WITH CHECK (private.has_permission('academics.manage'));

-- Teacher Assignments
CREATE POLICY "teacher_assignments_select_self" ON teacher_assignments
  FOR SELECT TO authenticated
  USING (teacher_id = (SELECT auth.uid()));

CREATE POLICY "teacher_assignments_admin" ON teacher_assignments
  FOR ALL TO authenticated
  USING (private.has_permission('academics.manage'))
  WITH CHECK (private.has_permission('academics.manage'));

-- Teacher can read assignments for their sections
CREATE POLICY "teacher_assignments_read_assigned" ON teacher_assignments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sections s
      WHERE s.id = teacher_assignments.section_id
        AND s.class_teacher_id = (SELECT auth.uid())
    )
  );

-- ============================================
-- STUDENTS
-- ============================================

-- Student reads own
CREATE POLICY "students_select_self" ON students
  FOR SELECT TO authenticated
  USING (profile_id = (SELECT auth.uid()));

-- Staff (admin/accountant) read all in school
CREATE POLICY "students_read_staff" ON students
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
  );

-- Teacher reads assigned students
CREATE POLICY "students_read_assigned" ON students
  FOR SELECT TO authenticated
  USING (
    private.is_teacher()
    AND EXISTS (
      SELECT 1 FROM student_enrollments se
      JOIN teacher_assignments ta ON ta.section_id = se.section_id
      WHERE se.student_id = students.id
        AND ta.teacher_id = (SELECT auth.uid())
        AND se.status = 'active'
    )
  );

-- Accountant/Admin manage
CREATE POLICY "students_insert" ON students
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission('students.create') AND school_id = private.auth_school_id());

CREATE POLICY "students_update" ON students
  FOR UPDATE TO authenticated
  USING (private.has_permission('students.update') AND school_id = private.auth_school_id())
  WITH CHECK (private.has_permission('students.update') AND school_id = private.auth_school_id());

CREATE POLICY "students_delete" ON students
  FOR DELETE TO authenticated
  USING (private.has_permission('students.delete') AND school_id = private.auth_school_id());

-- ============================================
-- STUDENT_ENROLLMENTS
-- ============================================

-- Student reads own
CREATE POLICY "enrollments_select_self" ON student_enrollments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM students s
      WHERE s.id = student_enrollments.student_id
        AND s.profile_id = (SELECT auth.uid())
    )
  );

-- Staff read all
CREATE POLICY "enrollments_read_staff" ON student_enrollments
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND EXISTS (
      SELECT 1 FROM students s
      WHERE s.id = student_enrollments.student_id
        AND s.school_id = private.auth_school_id()
    )
  );

-- Teacher reads assigned
CREATE POLICY "enrollments_read_teacher" ON student_enrollments
  FOR SELECT TO authenticated
  USING (
    private.is_teacher()
    AND EXISTS (
      SELECT 1 FROM teacher_assignments ta
      WHERE ta.section_id = student_enrollments.section_id
        AND ta.teacher_id = (SELECT auth.uid())
        AND ta.academic_year_id = student_enrollments.academic_year_id
    )
  );

-- Admin/Accountant manage
CREATE POLICY "enrollments_insert" ON student_enrollments
  FOR INSERT TO authenticated
  WITH CHECK (private.has_permission('students.create'));

CREATE POLICY "enrollments_update" ON student_enrollments
  FOR UPDATE TO authenticated
  USING (private.has_permission('students.update'))
  WITH CHECK (private.has_permission('students.update'));

CREATE POLICY "enrollments_delete" ON student_enrollments
  FOR DELETE TO authenticated
  USING (private.has_permission('students.update'));

-- ============================================
-- TEACHER_ASSIGNMENTS (already defined above)
-- ============================================

-- ============================================
-- TIMETABLES
-- ============================================

CREATE POLICY "timetables_select" ON timetables
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM sections s
      JOIN classes c ON c.id = s.class_id
      WHERE s.id = timetables.section_id
        AND c.school_id = private.auth_school_id()
    )
  );

CREATE POLICY "timetables_admin_write" ON timetables
  FOR ALL TO authenticated
  USING (private.has_permission('academics.manage'))
  WITH CHECK (private.has_permission('academics.manage'));

-- ============================================
-- STUDENT_ATTENDANCE
-- ============================================

-- Student reads own
CREATE POLICY "attendance_select_self" ON student_attendance
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM students s
      WHERE s.id = student_attendance.student_id
        AND s.profile_id = (SELECT auth.uid())
    )
  );

-- Teacher reads/writes assigned (permission is checked so revokes are honored)
CREATE POLICY "attendance_teacher_write" ON student_attendance
  FOR ALL TO authenticated
  USING (
    private.has_permission('attendance.student.record')
    AND EXISTS (
      SELECT 1 FROM student_enrollments se
      JOIN teacher_assignments ta ON ta.section_id = se.section_id
      WHERE se.student_id = student_attendance.student_id
        AND ta.teacher_id = (SELECT auth.uid())
        AND se.status = 'active'
    )
  )
  WITH CHECK (
    private.has_permission('attendance.student.record')
    AND EXISTS (
      SELECT 1 FROM student_enrollments se
      JOIN teacher_assignments ta ON ta.section_id = se.section_id
      WHERE se.student_id = student_attendance.student_id
        AND ta.teacher_id = (SELECT auth.uid())
        AND se.status = 'active'
    )
  );

-- Admin/Accountant read all
CREATE POLICY "attendance_admin_read" ON student_attendance
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND EXISTS (
      SELECT 1 FROM students s
      WHERE s.id = student_attendance.student_id
        AND s.school_id = private.auth_school_id()
    )
  );

-- ============================================
-- STAFF_ATTENDANCE
-- ============================================

CREATE POLICY "staff_attendance_select_self" ON staff_attendance
  FOR SELECT TO authenticated
  USING (staff_id = (SELECT auth.uid()));

CREATE POLICY "staff_attendance_admin" ON staff_attendance
  FOR ALL TO authenticated
  USING (private.has_permission('attendance.staff.manage'))
  WITH CHECK (private.has_permission('attendance.staff.manage'));

CREATE POLICY "staff_attendance_accountant_read" ON staff_attendance
  FOR SELECT TO authenticated
  USING (private.has_permission('attendance.staff.read'));