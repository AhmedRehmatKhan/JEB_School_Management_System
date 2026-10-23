-- JEB OS Database Schema - Phase 1: Learning & Assessments
-- Assessments (quiz/exam/assignment) with per-student results, plus a
-- learning-resources catalog backed by the `learning-resources` storage bucket.
-- Teachers manage their own sections/classes; admins manage school-wide;
-- students read their own section's assessments and released results.

-- ============================================
-- HELPERS
-- ============================================

-- Check if the current teacher is assigned to any section of a class.
CREATE OR REPLACE FUNCTION private.teaches_class(p_class_id uuid, p_academic_year_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.teacher_assignments ta
    JOIN public.sections s ON s.id = ta.section_id
    WHERE ta.teacher_id = (SELECT auth.uid())
      AND s.class_id = p_class_id
      AND ta.academic_year_id = p_academic_year_id
  );
$$;

-- Check if the current student is actively enrolled in a class.
CREATE OR REPLACE FUNCTION private.enrolled_in_class(p_class_id uuid, p_academic_year_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.student_enrollments se
    JOIN public.students st ON st.id = se.student_id
    WHERE st.profile_id = (SELECT auth.uid())
      AND se.class_id = p_class_id
      AND se.academic_year_id = p_academic_year_id
      AND se.status = 'active'
  );
$$;

GRANT EXECUTE ON FUNCTION private.teaches_class(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.enrolled_in_class(uuid, uuid) TO authenticated;

-- ============================================
-- ASSESSMENTS
-- ============================================

CREATE TABLE assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  type assessment_type NOT NULL,
  total_marks integer NOT NULL CHECK (total_marks > 0),
  assessment_date date NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  results_released_at timestamptz,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (section_id, subject_id, assessment_date, title)
);

CREATE INDEX idx_assessments_section_date ON assessments (section_id, assessment_date DESC);
CREATE INDEX idx_assessments_school_year ON assessments (school_id, academic_year_id);
CREATE INDEX idx_assessments_subject ON assessments (subject_id);

-- ============================================
-- ASSESSMENT RESULTS
-- ============================================

CREATE TABLE assessment_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  assessment_id uuid NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  marks_obtained numeric(7, 2) NOT NULL CHECK (marks_obtained >= 0),
  remarks text,
  graded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, student_id)
);

CREATE INDEX idx_assessment_results_assessment ON assessment_results (assessment_id);
CREATE INDEX idx_assessment_results_student ON assessment_results (student_id);

-- ============================================
-- LEARNING RESOURCES
-- ============================================

CREATE TABLE learning_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  class_id uuid REFERENCES classes(id) ON DELETE CASCADE,
  subject_id uuid REFERENCES subjects(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0 CHECK (file_size >= 0),
  mime_type text,
  is_published boolean NOT NULL DEFAULT false,
  uploaded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_learning_resources_school_year ON learning_resources (school_id, academic_year_id);
CREATE INDEX idx_learning_resources_class ON learning_resources (class_id);
CREATE INDEX idx_learning_resources_subject ON learning_resources (subject_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_resources ENABLE ROW LEVEL SECURITY;

-- Assessments: admin sees school-wide, teachers see sections they teach,
-- students see assessments for sections they are enrolled in.
CREATE POLICY "assessments_select_scope" ON assessments
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() AND school_id = private.auth_school_id())
    OR (private.is_teacher() AND private.teaches_section(section_id))
    OR (private.is_student() AND private.enrolled_in_section(section_id))
  );

CREATE POLICY "assessments_manage" ON assessments
  FOR ALL TO authenticated
  USING (
    school_id = private.auth_school_id()
    AND private.has_permission('assessments.create')
    AND (private.is_admin() OR (private.is_teacher() AND private.teaches_section(section_id)))
  )
  WITH CHECK (
    school_id = private.auth_school_id()
    AND private.has_permission('assessments.create')
    AND (private.is_admin() OR (private.is_teacher() AND private.teaches_section(section_id)))
  );

-- Results: admin reads school-wide, teachers read results for assessments they
-- teach, students read only their own result once the assessment is released.
CREATE POLICY "results_select_scope" ON assessment_results
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() AND school_id = private.auth_school_id())
    OR (
      private.is_teacher()
      AND EXISTS (
        SELECT 1 FROM public.assessments a
        WHERE a.id = assessment_id AND private.teaches_section(a.section_id)
      )
    )
    OR (
      private.is_student()
      AND student_id = private.current_student_id()
      AND EXISTS (
        SELECT 1 FROM public.assessments a
        WHERE a.id = assessment_id AND a.results_released_at IS NOT NULL
      )
    )
  );

CREATE POLICY "results_manage" ON assessment_results
  FOR ALL TO authenticated
  USING (
    school_id = private.auth_school_id()
    AND private.has_permission('assessments.grade')
    AND (
      private.is_admin()
      OR (
        private.is_teacher()
        AND EXISTS (
          SELECT 1 FROM public.assessments a
          WHERE a.id = assessment_id AND private.teaches_section(a.section_id)
        )
      )
    )
  )
  WITH CHECK (
    school_id = private.auth_school_id()
    AND private.has_permission('assessments.grade')
    AND (
      private.is_admin()
      OR (
        private.is_teacher()
        AND EXISTS (
          SELECT 1 FROM public.assessments a
          WHERE a.id = assessment_id AND private.teaches_section(a.section_id)
        )
      )
    )
  );

-- Learning resources: staff read school-wide; students read published
-- resources for their class (or school-wide resources). Teachers manage
-- resources for classes they teach; admins manage everything.
CREATE POLICY "resources_select_scope" ON learning_resources
  FOR SELECT TO authenticated
  USING (
    school_id = private.auth_school_id()
    AND (
      private.is_admin()
      OR private.is_teacher()
      OR (
        is_published
        AND (class_id IS NULL OR private.enrolled_in_class(class_id, academic_year_id))
      )
    )
  );

CREATE POLICY "resources_manage" ON learning_resources
  FOR ALL TO authenticated
  USING (
    school_id = private.auth_school_id()
    AND private.has_permission('learning.publish')
    AND (
      private.is_admin()
      OR (
        private.is_teacher()
        AND class_id IS NOT NULL
        AND private.teaches_class(class_id, academic_year_id)
      )
    )
  )
  WITH CHECK (
    school_id = private.auth_school_id()
    AND private.has_permission('learning.publish')
    AND (
      private.is_admin()
      OR (
        private.is_teacher()
        AND class_id IS NOT NULL
        AND private.teaches_class(class_id, academic_year_id)
      )
    )
  );

-- ============================================
-- STORAGE: refine learning-resources object policies
-- ============================================

DROP POLICY IF EXISTS "learning_resources_admin" ON storage.objects;

CREATE POLICY "learning_resources_insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'learning-resources'
    AND private.has_permission('learning.publish')
  );

CREATE POLICY "learning_resources_update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'learning-resources'
    AND private.has_permission('learning.publish')
    AND (owner = (SELECT auth.uid()) OR private.is_admin())
  )
  WITH CHECK (
    bucket_id = 'learning-resources'
    AND private.has_permission('learning.publish')
    AND (owner = (SELECT auth.uid()) OR private.is_admin())
  );

CREATE POLICY "learning_resources_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'learning-resources'
    AND private.has_permission('learning.publish')
    AND (owner = (SELECT auth.uid()) OR private.is_admin())
  );

-- ============================================
-- TRIGGERS
-- ============================================

CREATE TRIGGER set_updated_at_assessments
  BEFORE UPDATE ON assessments
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_assessment_results
  BEFORE UPDATE ON assessment_results
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_learning_resources
  BEFORE UPDATE ON learning_resources
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER audit_assessments
  AFTER INSERT OR UPDATE OR DELETE ON assessments
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_assessment_results
  AFTER INSERT OR UPDATE OR DELETE ON assessment_results
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_learning_resources
  AFTER INSERT OR UPDATE OR DELETE ON learning_resources
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();
