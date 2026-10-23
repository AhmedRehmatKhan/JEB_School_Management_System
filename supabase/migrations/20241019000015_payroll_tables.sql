-- JEB OS Database Schema - Phase 1: Payroll Module
-- Staff salary profiles (basic + allowances in paisa), monthly payroll runs
-- (draft -> approved -> paid), and per-staff payslips snapshotted at run
-- creation. Accountants process payroll; only admins approve runs. Staff can
-- read their own payslips.

-- ============================================
-- PAYROLL RUN STATUS ENUM
-- ============================================

CREATE TYPE payroll_run_status AS ENUM ('draft', 'approved', 'paid');

-- ============================================
-- SALARY PROFILES (one per staff user)
-- ============================================

CREATE TABLE salary_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  basic_paisa bigint NOT NULL CHECK (basic_paisa > 0),
  allowances_paisa bigint NOT NULL DEFAULT 0 CHECK (allowances_paisa >= 0),
  effective_on date NOT NULL DEFAULT CURRENT_DATE,
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

CREATE INDEX idx_salary_profiles_school ON salary_profiles (school_id);

-- ============================================
-- PAYROLL RUNS (one per month)
-- ============================================

CREATE TABLE payroll_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  period_year smallint NOT NULL CHECK (period_year BETWEEN 2020 AND 2100),
  period_month smallint NOT NULL CHECK (period_month BETWEEN 1 AND 12),
  status payroll_run_status NOT NULL DEFAULT 'draft',
  note text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  approved_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, period_year, period_month)
);

CREATE INDEX idx_payroll_runs_school_period ON payroll_runs (school_id, period_year DESC, period_month DESC);

-- ============================================
-- PAYSLIPS (snapshot per staff member per run)
-- ============================================

CREATE TABLE payslips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES payroll_runs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  basic_paisa bigint NOT NULL CHECK (basic_paisa > 0),
  allowances_paisa bigint NOT NULL DEFAULT 0 CHECK (allowances_paisa >= 0),
  deductions_paisa bigint NOT NULL DEFAULT 0 CHECK (deductions_paisa >= 0),
  net_paisa bigint GENERATED ALWAYS AS (basic_paisa + allowances_paisa - deductions_paisa) STORED,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, user_id),
  CONSTRAINT deductions_within_gross CHECK (deductions_paisa <= basic_paisa + allowances_paisa)
);

CREATE INDEX idx_payslips_run ON payslips (run_id);
CREATE INDEX idx_payslips_user ON payslips (user_id, created_at DESC);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE salary_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payslips ENABLE ROW LEVEL SECURITY;

-- Salary profiles: payroll readers only (admin + accountant). Staff do not
-- read the salary table directly; their own figures appear on payslips.
CREATE POLICY "salary_profiles_read" ON salary_profiles
  FOR SELECT TO authenticated
  USING (
    private.has_permission('payroll.read')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "salary_profiles_manage" ON salary_profiles
  FOR ALL TO authenticated
  USING (
    private.has_permission('payroll.manage')
    AND school_id = private.auth_school_id()
  )
  WITH CHECK (
    private.has_permission('payroll.manage')
    AND school_id = private.auth_school_id()
  );

-- Runs: payroll readers see all runs; staff see runs containing their payslip.
CREATE POLICY "payroll_runs_read" ON payroll_runs
  FOR SELECT TO authenticated
  USING (
    private.has_permission('payroll.read')
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "payroll_runs_read_own" ON payroll_runs
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM payslips p
      WHERE p.run_id = payroll_runs.id
        AND p.user_id = (SELECT auth.uid())
    )
  );

CREATE POLICY "payroll_runs_manage" ON payroll_runs
  FOR ALL TO authenticated
  USING (
    private.has_permission('payroll.manage')
    AND school_id = private.auth_school_id()
  )
  WITH CHECK (
    private.has_permission('payroll.manage')
    AND school_id = private.auth_school_id()
  );

-- Payslips: staff read their own; payroll readers read all; edits only while
-- the parent run is still a draft.
CREATE POLICY "payslips_read_self" ON payslips
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "payslips_read_payroll" ON payslips
  FOR SELECT TO authenticated
  USING (
    private.has_permission('payroll.read')
    AND run_id IN (
      SELECT id FROM payroll_runs WHERE school_id = private.auth_school_id()
    )
  );

CREATE POLICY "payslips_manage_draft" ON payslips
  FOR ALL TO authenticated
  USING (
    private.has_permission('payroll.manage')
    AND run_id IN (
      SELECT id FROM payroll_runs
      WHERE school_id = private.auth_school_id() AND status = 'draft'
    )
  )
  WITH CHECK (
    private.has_permission('payroll.manage')
    AND run_id IN (
      SELECT id FROM payroll_runs
      WHERE school_id = private.auth_school_id() AND status = 'draft'
    )
  );

-- ============================================
-- TRIGGERS
-- ============================================

CREATE TRIGGER set_updated_at_salary_profiles
  BEFORE UPDATE ON salary_profiles
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_payroll_runs
  BEFORE UPDATE ON payroll_runs
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_payslips
  BEFORE UPDATE ON payslips
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER audit_salary_profiles
  AFTER INSERT OR UPDATE OR DELETE ON salary_profiles
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_payroll_runs
  AFTER INSERT OR UPDATE OR DELETE ON payroll_runs
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_payslips
  AFTER INSERT OR UPDATE OR DELETE ON payslips
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

-- ============================================
-- ROLE PERMISSIONS: accountants process payroll (admin already has all;
-- only admins hold payroll.approve).
-- ============================================

INSERT INTO role_permissions (role, permission_code) VALUES
  ('accountant', 'payroll.read'),
  ('accountant', 'payroll.manage')
ON CONFLICT DO NOTHING;
