-- Tighten assessments visibility for students: only published assessments.
-- (Teachers see drafts for sections they teach; admins see school-wide.)

DROP POLICY IF EXISTS "assessments_select_scope" ON assessments;

CREATE POLICY "assessments_select_scope" ON assessments
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() AND school_id = private.auth_school_id())
    OR (private.is_teacher() AND private.teaches_section(section_id))
    OR (
      private.is_student()
      AND is_published
      AND private.enrolled_in_section(section_id)
    )
  );
