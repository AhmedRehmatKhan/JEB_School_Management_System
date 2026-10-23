-- JEB OS Database Schema - Phase 1: Study Groups and Live Classes
-- Study groups (membership + discussion thread) and scheduled live sessions.
-- Groups are visible to managers or their own members; messages can be posted
-- by members. Live sessions are visible to anyone who can join, managed by
-- live.manage holders.

-- ============================================
-- STUDY GROUPS
-- ============================================

CREATE TABLE study_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  subject_id uuid REFERENCES subjects(id) ON DELETE SET NULL,
  section_id uuid REFERENCES sections(id) ON DELETE SET NULL,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  is_archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_study_groups_school ON study_groups (school_id, is_archived, created_at DESC);

CREATE TABLE study_group_members (
  group_id uuid NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  added_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE INDEX idx_study_group_members_user ON study_group_members (user_id);

-- Is the current user a member of this study group?
CREATE OR REPLACE FUNCTION private.is_group_member(p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.study_group_members m
    WHERE m.group_id = p_group_id
      AND m.user_id = (SELECT auth.uid())
  );
$$;

GRANT EXECUTE ON FUNCTION private.is_group_member(uuid) TO authenticated;

CREATE TABLE study_group_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES study_groups(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  author_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_study_group_messages_group
  ON study_group_messages (group_id, created_at DESC);

-- ============================================
-- LIVE SESSIONS
-- ============================================

CREATE TABLE live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  section_id uuid REFERENCES sections(id) ON DELETE SET NULL,
  subject_id uuid REFERENCES subjects(id) ON DELETE SET NULL,
  join_url text NOT NULL,
  scheduled_start timestamptz NOT NULL,
  scheduled_end timestamptz,
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'live', 'ended', 'cancelled')),
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_live_sessions_school ON live_sessions (school_id, scheduled_start DESC);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE study_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_group_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE live_sessions ENABLE ROW LEVEL SECURITY;

-- Groups: managers see every group, members see their own.
CREATE POLICY "study_groups_read" ON study_groups
  FOR SELECT TO authenticated
  USING (
    private.has_permission('groups.read')
    AND school_id = private.auth_school_id()
    AND (
      private.has_permission('groups.manage')
      OR private.is_group_member(study_groups.id)
    )
  );

CREATE POLICY "study_groups_insert" ON study_groups
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_permission('groups.create')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "study_groups_update" ON study_groups
  FOR UPDATE TO authenticated
  USING (
    private.has_permission('groups.manage')
    AND school_id = private.auth_school_id()
  )
  WITH CHECK (
    private.has_permission('groups.manage')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "study_groups_delete" ON study_groups
  FOR DELETE TO authenticated
  USING (
    private.has_permission('groups.manage')
    AND school_id = private.auth_school_id()
  );

-- Membership: members and managers can read; managers maintain the roster.
CREATE POLICY "study_group_members_read" ON study_group_members
  FOR SELECT TO authenticated
  USING (
    private.has_permission('groups.read')
    AND school_id = private.auth_school_id()
    AND (
      private.is_group_member(study_group_members.group_id)
      OR private.has_permission('groups.manage')
    )
  );

CREATE POLICY "study_group_members_insert" ON study_group_members
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_permission('groups.manage')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "study_group_members_delete" ON study_group_members
  FOR DELETE TO authenticated
  USING (
    private.has_permission('groups.manage')
    AND school_id = private.auth_school_id()
  );

-- Messages: members read and post; moderators can read/remove any message.
CREATE POLICY "study_group_messages_read" ON study_group_messages
  FOR SELECT TO authenticated
  USING (
    private.has_permission('groups.read')
    AND school_id = private.auth_school_id()
    AND (
      private.is_group_member(study_group_messages.group_id)
      OR private.has_permission('groups.moderate')
    )
  );

CREATE POLICY "study_group_messages_insert" ON study_group_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_permission('groups.message')
    AND school_id = private.auth_school_id()
    AND private.is_group_member(study_group_messages.group_id)
    AND author_id = (SELECT auth.uid())
  );

CREATE POLICY "study_group_messages_delete" ON study_group_messages
  FOR DELETE TO authenticated
  USING (
    private.has_permission('groups.moderate')
    AND school_id = private.auth_school_id()
  );

-- Live sessions: joiners read, creators create, managers update/cancel.
CREATE POLICY "live_sessions_read" ON live_sessions
  FOR SELECT TO authenticated
  USING (
    private.has_permission('live.join')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "live_sessions_insert" ON live_sessions
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_permission('live.create')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "live_sessions_update" ON live_sessions
  FOR UPDATE TO authenticated
  USING (
    private.has_permission('live.manage')
    AND school_id = private.auth_school_id()
  )
  WITH CHECK (
    private.has_permission('live.manage')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "live_sessions_delete" ON live_sessions
  FOR DELETE TO authenticated
  USING (
    private.has_permission('live.manage')
    AND school_id = private.auth_school_id()
  );

-- ============================================
-- TRIGGERS
-- ============================================

CREATE TRIGGER set_updated_at_study_groups
  BEFORE UPDATE ON study_groups
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_live_sessions
  BEFORE UPDATE ON live_sessions
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER audit_study_groups
  AFTER INSERT OR UPDATE OR DELETE ON study_groups
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_study_group_members
  AFTER INSERT OR UPDATE OR DELETE ON study_group_members
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_study_group_messages
  AFTER INSERT OR UPDATE OR DELETE ON study_group_messages
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_live_sessions
  AFTER INSERT OR UPDATE OR DELETE ON live_sessions
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();
