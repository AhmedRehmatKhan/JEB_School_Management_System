-- JEB OS Database Schema - Phase 1: Payroll RLS recursion fix
--
-- The payslips manage/read policies referenced payroll_runs, while the
-- payroll_runs "own run" policy referenced payslips - Postgres aborted with
-- "infinite recursion detected in policy for relation payslips". Relationship
-- checks now go through SECURITY DEFINER helpers in the private schema
-- (same pattern as migration 09).

-- ============================================
-- HELPERS
-- ============================================

-- Does the current user own a payslip in this run?
CREATE OR REPLACE FUNCTION private.has_payslip_for_run(p_run_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.payslips p
    WHERE p.run_id = p_run_id AND p.user_id = (SELECT auth.uid())
  );
$$;

-- Does this run belong to this school?
CREATE OR REPLACE FUNCTION private.run_belongs_to_school(p_run_id uuid, p_school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.payroll_runs r
    WHERE r.id = p_run_id AND r.school_id = p_school_id
  );
$$;

-- Is this run a draft within this school?
CREATE OR REPLACE FUNCTION private.run_is_draft_in_school(p_run_id uuid, p_school_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.payroll_runs r
    WHERE r.id = p_run_id AND r.school_id = p_school_id AND r.status = 'draft'
  );
$$;

GRANT EXECUTE ON FUNCTION private.has_payslip_for_run(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.run_belongs_to_school(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.run_is_draft_in_school(uuid, uuid) TO authenticated;

-- ============================================
-- POLICY REWRITES
-- ============================================

DROP POLICY IF EXISTS "payroll_runs_read_own" ON payroll_runs;
CREATE POLICY "payroll_runs_read_own" ON payroll_runs
  FOR SELECT TO authenticated
  USING (private.has_payslip_for_run(payroll_runs.id));

DROP POLICY IF EXISTS "payslips_read_payroll" ON payslips;
CREATE POLICY "payslips_read_payroll" ON payslips
  FOR SELECT TO authenticated
  USING (
    private.has_permission('payroll.read')
    AND private.run_belongs_to_school(payslips.run_id, private.auth_school_id())
  );

DROP POLICY IF EXISTS "payslips_manage_draft" ON payslips;
CREATE POLICY "payslips_manage_draft" ON payslips
  FOR ALL TO authenticated
  USING (
    private.has_permission('payroll.manage')
    AND private.run_is_draft_in_school(payslips.run_id, private.auth_school_id())
  )
  WITH CHECK (
    private.has_permission('payroll.manage')
    AND private.run_is_draft_in_school(payslips.run_id, private.auth_school_id())
  );
