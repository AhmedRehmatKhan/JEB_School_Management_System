-- JEB OS Database Schema - Phase 1: RLS Helper Functions and Policies

-- Helper Functions (SECURITY DEFINER, stable, search_path pinned)

-- Get current user's school_id
CREATE OR REPLACE FUNCTION private.auth_school_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT school_id FROM public.profiles WHERE id = (SELECT auth.uid());
$$;

-- Check if current user has a specific role
CREATE OR REPLACE FUNCTION private.has_role(p_role user_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = (SELECT auth.uid()) AND role = p_role
  );
$$;

-- Check if current user is active
CREATE OR REPLACE FUNCTION private.is_active_user()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT status = 'active' FROM public.profiles WHERE id = (SELECT auth.uid());
$$;

-- Check if current user is admin
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = (SELECT auth.uid()) AND role = 'admin'
  );
$$;

-- Check if current user is accountant
CREATE OR REPLACE FUNCTION private.is_accountant()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = (SELECT auth.uid()) AND role = 'accountant'
  );
$$;

-- Check if current user is teacher
CREATE OR REPLACE FUNCTION private.is_teacher()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = (SELECT auth.uid()) AND role = 'teacher'
  );
$$;

-- Check if current user is student
CREATE OR REPLACE FUNCTION private.is_student()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = (SELECT auth.uid()) AND role = 'student'
  );
$$;

-- Get current user's profile id (same as auth.uid but explicit)
CREATE OR REPLACE FUNCTION private.current_profile_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (SELECT auth.uid())::uuid;
$$;

-- Get current user's student_id (for students)
CREATE OR REPLACE FUNCTION private.current_student_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT id FROM public.students WHERE profile_id = (SELECT auth.uid());
$$;

-- Check if current user is assigned to a section (teacher)
CREATE OR REPLACE FUNCTION private.teaches_section(p_section_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teacher_assignments ta
    JOIN public.sections s ON s.id = ta.section_id
    WHERE ta.teacher_id = (SELECT auth.uid())
      AND ta.section_id = p_section_id
      AND ta.academic_year_id = (
        SELECT id FROM public.academic_years WHERE is_current = true AND school_id = private.auth_school_id()
      )
  );
$$;

-- Check if current user's student is enrolled in a section
CREATE OR REPLACE FUNCTION private.enrolled_in_section(p_section_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.student_enrollments se
    JOIN public.students s ON s.id = se.student_id
    WHERE s.profile_id = (SELECT auth.uid())
      AND se.section_id = p_section_id
      AND se.status = 'active'
  );
$$;

-- Check if current user can read a student profile
CREATE OR REPLACE FUNCTION private.can_read_student(p_student_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.students s
    WHERE s.id = p_student_id
      AND (
        s.profile_id = (SELECT auth.uid())
        OR private.is_admin()
        OR private.is_accountant()
        OR EXISTS (
          SELECT 1 FROM public.teacher_assignments ta
          JOIN public.student_enrollments se ON se.section_id = ta.section_id
          WHERE ta.teacher_id = (SELECT auth.uid())
            AND se.student_id = p_student_id
            AND se.status = 'active'
        )
      )
  );
$$;

-- Check if current user can manage a student
CREATE OR REPLACE FUNCTION private.can_manage_student(p_student_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT private.is_admin() OR private.is_accountant();
$$;

-- Check permission from role_permissions
CREATE OR REPLACE FUNCTION private.has_permission(p_permission text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (
    EXISTS (
      SELECT 1 FROM public.user_roles ur
      JOIN public.role_permissions rp ON rp.role = ur.role
      WHERE ur.user_id = (SELECT auth.uid())
        AND rp.permission_code = p_permission
    )
    OR EXISTS (
      SELECT 1 FROM public.user_permission_overrides upo
      WHERE upo.user_id = (SELECT auth.uid())
        AND upo.permission_code = p_permission
        AND upo.effect = 'grant'
    )
  ) AND NOT EXISTS (
    SELECT 1 FROM public.user_permission_overrides upo
    WHERE upo.user_id = (SELECT auth.uid())
      AND upo.permission_code = p_permission
      AND upo.effect = 'revoke'
  );
$$;

-- Grant execute on helpers
GRANT EXECUTE ON FUNCTION private.auth_school_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_role(user_role) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_active_user() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_accountant() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_teacher() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_student() TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_profile_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.current_student_id() TO authenticated;
GRANT EXECUTE ON FUNCTION private.teaches_section(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.enrolled_in_section(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_read_student(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_manage_student(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_permission(text) TO authenticated;