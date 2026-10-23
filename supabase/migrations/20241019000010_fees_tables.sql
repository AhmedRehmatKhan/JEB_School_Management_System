-- JEB OS Database Schema - Phase 1: Fees Module
-- Fee structures (per class/year), student invoices, and payments.
-- Invoice status is kept in sync with verified payments by a trigger, and the
-- invoice_balances view exposes net/paid/balance/overdue for list screens.

-- ============================================
-- PAYMENT METHOD ENUM
-- ============================================

CREATE TYPE payment_method AS ENUM (
  'cash',
  'bank_transfer',
  'jazzcash',
  'easypaisa',
  'cheque',
  'card',
  'other'
);

-- ============================================
-- FEE STRUCTURES (per class + academic year)
-- ============================================

CREATE TABLE fee_structures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  name text NOT NULL,
  amount_paisa bigint NOT NULL CHECK (amount_paisa >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (academic_year_id, class_id, name)
);

CREATE INDEX idx_fee_structures_year_class ON fee_structures (academic_year_id, class_id);

-- ============================================
-- STUDENT INVOICES
-- ============================================

CREATE TABLE student_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  invoice_no text NOT NULL,
  title text NOT NULL,
  amount_paisa bigint NOT NULL CHECK (amount_paisa > 0),
  discount_paisa bigint NOT NULL DEFAULT 0 CHECK (discount_paisa >= 0),
  due_date date NOT NULL,
  status invoice_status NOT NULL DEFAULT 'issued',
  notes text,
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, invoice_no),
  CONSTRAINT discount_within_amount CHECK (discount_paisa <= amount_paisa)
);

CREATE INDEX idx_student_invoices_student ON student_invoices (student_id, academic_year_id);
CREATE INDEX idx_student_invoices_status_due ON student_invoices (status, due_date);
CREATE INDEX idx_student_invoices_school_year ON student_invoices (school_id, academic_year_id);

-- ============================================
-- FEE PAYMENTS
-- ============================================

CREATE TABLE fee_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES student_invoices(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  receipt_no text NOT NULL,
  amount_paisa bigint NOT NULL CHECK (amount_paisa > 0),
  method payment_method NOT NULL,
  reference text,
  paid_at timestamptz NOT NULL DEFAULT now(),
  status payment_status NOT NULL DEFAULT 'verified',
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, receipt_no)
);

CREATE INDEX idx_fee_payments_invoice ON fee_payments (invoice_id);
CREATE INDEX idx_fee_payments_student ON fee_payments (student_id, paid_at DESC);
CREATE INDEX idx_fee_payments_school_paid ON fee_payments (school_id, paid_at DESC);

-- ============================================
-- INVOICE STATUS RECALCULATION
-- ============================================

-- Recompute one invoice's status from its verified payments.
CREATE OR REPLACE FUNCTION private.recalc_invoice_status_for(p_invoice_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_amount bigint;
  v_discount bigint;
  v_status public.invoice_status;
  v_paid bigint;
  v_new public.invoice_status;
BEGIN
  SELECT amount_paisa, discount_paisa, status
    INTO v_amount, v_discount, v_status
  FROM public.student_invoices
  WHERE id = p_invoice_id;

  IF NOT FOUND OR v_status = 'cancelled' THEN
    RETURN;
  END IF;

  SELECT COALESCE(SUM(amount_paisa), 0)
    INTO v_paid
  FROM public.fee_payments
  WHERE invoice_id = p_invoice_id AND status = 'verified';

  IF v_paid >= (v_amount - v_discount) THEN
    v_new := 'paid';
  ELSIF v_status = 'paid' THEN
    v_new := 'issued';
  ELSE
    v_new := v_status;
  END IF;

  IF v_new IS DISTINCT FROM v_status THEN
    UPDATE public.student_invoices SET status = v_new WHERE id = p_invoice_id;
  END IF;
END;
$$;

-- Trigger: payments inserted/updated/deleted -> recalc affected invoice(s).
CREATE OR REPLACE FUNCTION private.trg_recalc_invoice_from_payment()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM private.recalc_invoice_status_for(OLD.invoice_id);
    RETURN NULL;
  END IF;

  PERFORM private.recalc_invoice_status_for(NEW.invoice_id);

  IF TG_OP = 'UPDATE' AND OLD.invoice_id IS DISTINCT FROM NEW.invoice_id THEN
    PERFORM private.recalc_invoice_status_for(OLD.invoice_id);
  END IF;

  RETURN NULL;
END;
$$;

CREATE TRIGGER recalc_invoice_from_payment
  AFTER INSERT OR UPDATE OR DELETE ON fee_payments
  FOR EACH ROW EXECUTE FUNCTION private.trg_recalc_invoice_from_payment();

-- Trigger: invoice amount/discount edits -> recalc.
CREATE OR REPLACE FUNCTION private.trg_recalc_invoice_from_invoice()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM private.recalc_invoice_status_for(NEW.id);
  RETURN NULL;
END;
$$;

CREATE TRIGGER recalc_invoice_from_invoice
  AFTER INSERT OR UPDATE OF amount_paisa, discount_paisa ON student_invoices
  FOR EACH ROW EXECUTE FUNCTION private.trg_recalc_invoice_from_invoice();

-- ============================================
-- UPDATED_AT TRIGGERS
-- ============================================

CREATE TRIGGER set_updated_at_fee_structures
  BEFORE UPDATE ON fee_structures
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_student_invoices
  BEFORE UPDATE ON student_invoices
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_fee_payments
  BEFORE UPDATE ON fee_payments
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

-- ============================================
-- INVOICE BALANCES VIEW
-- ============================================

CREATE VIEW invoice_balances WITH (security_invoker = true) AS
SELECT
  i.id,
  i.school_id,
  i.student_id,
  i.academic_year_id,
  i.invoice_no,
  i.title,
  i.amount_paisa,
  i.discount_paisa,
  (i.amount_paisa - i.discount_paisa) AS net_paisa,
  COALESCE(p.paid_paisa, 0) AS paid_paisa,
  (i.amount_paisa - i.discount_paisa - COALESCE(p.paid_paisa, 0)) AS balance_paisa,
  i.due_date,
  i.status,
  i.notes,
  i.created_at,
  (
    i.status = 'issued'
    AND i.due_date < CURRENT_DATE
    AND (i.amount_paisa - i.discount_paisa - COALESCE(p.paid_paisa, 0)) > 0
  ) AS is_overdue
FROM public.student_invoices i
LEFT JOIN (
  SELECT invoice_id, SUM(amount_paisa) AS paid_paisa
  FROM public.fee_payments
  WHERE status = 'verified'
  GROUP BY invoice_id
) p ON p.invoice_id = i.id;

GRANT SELECT ON invoice_balances TO authenticated;

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_payments ENABLE ROW LEVEL SECURITY;

-- Fee structures: staff management roles only (teachers have no fee permissions).
CREATE POLICY "fee_structures_read_staff" ON fee_structures
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "fee_structures_manage" ON fee_structures
  FOR ALL TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
    AND private.has_permission('fees.manage')
  )
  WITH CHECK (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
    AND private.has_permission('fees.manage')
  );

-- Invoices: students read their own; management roles read school-wide.
CREATE POLICY "invoices_select_self" ON student_invoices
  FOR SELECT TO authenticated
  USING (student_id = private.current_student_id());

CREATE POLICY "invoices_read_staff" ON student_invoices
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "invoices_manage" ON student_invoices
  FOR ALL TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
    AND private.has_permission('fees.manage')
  )
  WITH CHECK (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
    AND private.has_permission('fees.manage')
  );

-- Payments: students read their own; management roles read school-wide.
CREATE POLICY "payments_select_self" ON fee_payments
  FOR SELECT TO authenticated
  USING (student_id = private.current_student_id());

CREATE POLICY "payments_read_staff" ON fee_payments
  FOR SELECT TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
  );

CREATE POLICY "payments_manage" ON fee_payments
  FOR ALL TO authenticated
  USING (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
    AND (private.has_permission('fees.manage') OR private.has_permission('payments.verify'))
  )
  WITH CHECK (
    (private.is_admin() OR private.is_accountant())
    AND school_id = private.auth_school_id()
    AND (private.has_permission('fees.manage') OR private.has_permission('payments.verify'))
  );

-- ============================================
-- AUDIT TRIGGERS
-- ============================================

CREATE TRIGGER audit_fee_structures
  AFTER INSERT OR UPDATE OR DELETE ON fee_structures
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_student_invoices
  AFTER INSERT OR UPDATE OR DELETE ON student_invoices
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_fee_payments
  AFTER INSERT OR UPDATE OR DELETE ON fee_payments
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();
