-- JEB OS Database Schema - Phase 1: Recruitment Module
-- Job postings and applicants with a simple hiring pipeline
-- (applied -> shortlisted -> interviewed -> offered -> hired/rejected).
-- Admins manage postings and applicants; stage/rating evaluation is gated
-- behind recruitment.evaluate.

-- ============================================
-- JOB POSTINGS
-- ============================================

CREATE TABLE job_postings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  title text NOT NULL,
  department text,
  employment_type text NOT NULL DEFAULT 'full_time'
    CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'internship')),
  description text NOT NULL,
  requirements text,
  positions smallint NOT NULL DEFAULT 1 CHECK (positions BETWEEN 1 AND 99),
  closes_on date,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  posted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_job_postings_school ON job_postings (school_id, status, created_at DESC);

-- ============================================
-- JOB APPLICANTS (pipeline per posting)
-- ============================================

CREATE TABLE job_applicants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  posting_id uuid NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  phone text,
  stage text NOT NULL DEFAULT 'applied'
    CHECK (stage IN ('applied', 'shortlisted', 'interviewed', 'offered', 'hired', 'rejected')),
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  notes text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_job_applicants_posting ON job_applicants (posting_id, created_at DESC);
CREATE INDEX idx_job_applicants_school ON job_applicants (school_id);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE job_postings ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_applicants ENABLE ROW LEVEL SECURITY;

-- Postings: recruitment readers see them; recruitment managers create/update.
CREATE POLICY "job_postings_read" ON job_postings
  FOR SELECT TO authenticated
  USING (
    private.has_permission('recruitment.read')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "job_postings_manage" ON job_postings
  FOR ALL TO authenticated
  USING (
    private.has_permission('recruitment.manage')
    AND school_id = private.auth_school_id()
  )
  WITH CHECK (
    private.has_permission('recruitment.manage')
    AND school_id = private.auth_school_id()
  );

-- Applicants: readers see all applicants; managers add them; evaluators move
-- them through the pipeline and record ratings/notes.
CREATE POLICY "job_applicants_read" ON job_applicants
  FOR SELECT TO authenticated
  USING (
    private.has_permission('recruitment.read')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "job_applicants_insert" ON job_applicants
  FOR INSERT TO authenticated
  WITH CHECK (
    private.has_permission('recruitment.manage')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "job_applicants_evaluate" ON job_applicants
  FOR UPDATE TO authenticated
  USING (
    private.has_permission('recruitment.evaluate')
    AND school_id = private.auth_school_id()
  )
  WITH CHECK (
    private.has_permission('recruitment.evaluate')
    AND school_id = private.auth_school_id()
  );

-- ============================================
-- TRIGGERS
-- ============================================

CREATE TRIGGER set_updated_at_job_postings
  BEFORE UPDATE ON job_postings
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_job_applicants
  BEFORE UPDATE ON job_applicants
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER audit_job_postings
  AFTER INSERT OR UPDATE OR DELETE ON job_postings
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_job_applicants
  AFTER INSERT OR UPDATE OR DELETE ON job_applicants
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();
