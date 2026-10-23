-- JEB OS Database Schema - Phase 1: Communication (Announcements)
-- School-wide / class / section targeted announcements with per-user read
-- tracking. Admins manage everything; teachers manage their own posts and
-- may target school-wide or classes they teach. Everyone reads published,
-- unexpired announcements for their audience; teachers also see their drafts.

-- ============================================
-- ANNOUNCEMENTS
-- ============================================

CREATE TABLE announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  class_id uuid REFERENCES classes(id) ON DELETE CASCADE,
  section_id uuid REFERENCES sections(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  expires_at timestamptz,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT announcements_section_requires_class
    CHECK (section_id IS NULL OR class_id IS NOT NULL)
);

CREATE INDEX idx_announcements_school_year ON announcements (school_id, academic_year_id);
CREATE INDEX idx_announcements_class ON announcements (class_id);
CREATE INDEX idx_announcements_section ON announcements (section_id);
CREATE INDEX idx_announcements_published ON announcements (is_published, expires_at);

-- ============================================
-- ANNOUNCEMENT READS
-- ============================================

CREATE TABLE announcement_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  announcement_id uuid NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (announcement_id, user_id)
);

CREATE INDEX idx_announcement_reads_user ON announcement_reads (user_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcement_reads ENABLE ROW LEVEL SECURITY;

-- Read scope: admins see everything; teachers see their own drafts plus
-- published posts for school-wide / their classes; students see published
-- posts for school-wide / their class or section; other staff see
-- school-wide posts. Expired posts stay visible only to their manager.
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
          OR (private.is_teacher() AND private.teaches_class(class_id, academic_year_id))
          OR (private.is_student() AND private.enrolled_in_class(class_id, academic_year_id))
        )
      )
    )
  );

-- Manage scope: admins manage all; teachers manage their own posts and
-- cannot target classes they do not teach.
CREATE POLICY "announcements_manage" ON announcements
  FOR ALL TO authenticated
  USING (
    school_id = private.auth_school_id()
    AND private.has_permission('announcements.publish')
    AND (private.is_admin() OR created_by = (SELECT auth.uid()))
  )
  WITH CHECK (
    school_id = private.auth_school_id()
    AND private.has_permission('announcements.publish')
    AND (
      private.is_admin()
      OR (
        private.is_teacher()
        AND created_by = (SELECT auth.uid())
        AND (class_id IS NULL OR private.teaches_class(class_id, academic_year_id))
      )
    )
  );

-- Reads are personal: users create/see only their own read markers.
CREATE POLICY "announcement_reads_self" ON announcement_reads
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ============================================
-- TRIGGERS
-- ============================================

CREATE TRIGGER set_updated_at_announcements
  BEFORE UPDATE ON announcements
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER audit_announcements
  AFTER INSERT OR UPDATE OR DELETE ON announcements
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();
