-- Refine announcement visibility: section-targeted posts should only reach
-- teachers/students related to that exact section, not the whole class.

DROP POLICY IF EXISTS "announcements_select_scope" ON announcements;

CREATE POLICY "announcements_select_scope" ON announcements
  FOR SELECT TO authenticated
  USING (
    school_id = private.auth_school_id()
    AND (
      private.is_admin()
      OR (private.is_teacher() AND created_by = (SELECT auth.uid()))
      OR (
        is_published
        AND (expires_at IS NULL OR expires_at > now())
        AND (
          class_id IS NULL
          OR (
            private.is_teacher()
            AND private.teaches_class(class_id, academic_year_id)
            AND (section_id IS NULL OR private.teaches_section(section_id))
          )
          OR (
            private.is_student()
            AND private.enrolled_in_class(class_id, academic_year_id)
            AND (section_id IS NULL OR private.enrolled_in_section(section_id))
          )
        )
      )
    )
  );
