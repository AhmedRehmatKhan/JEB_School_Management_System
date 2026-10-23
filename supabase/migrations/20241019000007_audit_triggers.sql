-- JEB OS Database Schema - Phase 1: Audit Triggers

-- Audit trigger function
CREATE OR REPLACE FUNCTION private.audit_trigger_function()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_actor_id uuid := COALESCE((SELECT auth.uid()), current_setting('app.audit.actor_id', true)::uuid);
  v_actor_role public.user_role;
  v_school_id uuid;
  v_action text := TG_OP;
  v_entity_type text := TG_TABLE_NAME;
  v_entity_id text;
  v_before jsonb;
  v_after jsonb;
  v_ip inet := COALESCE(current_setting('app.audit.ip', true)::inet, NULL);
  v_user_agent text := current_setting('app.audit.user_agent', true);
BEGIN
  -- Skip if no actor (system operations)
  IF v_actor_id IS NULL THEN
    RETURN NEW;
  END IF;

  -- Resolve entity id depending on operation
  IF TG_OP = 'DELETE' THEN
    v_entity_id := OLD.id::text;
  ELSE
    v_entity_id := NEW.id::text;
  END IF;

  -- Get actor role
  SELECT role INTO v_actor_role FROM public.user_roles WHERE user_id = v_actor_id LIMIT 1;

  -- Get school_id from actor profile
  SELECT school_id INTO v_school_id FROM public.profiles WHERE id = v_actor_id;

  -- Build before/after JSON (redact sensitive fields)
  v_before := CASE
    WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) - 'password' - 'encrypted_password' - 'recovery_email'
    ELSE NULL
  END;
  v_after := CASE
    WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) - 'password' - 'encrypted_password' - 'recovery_email'
    ELSE NULL
  END;

  INSERT INTO public.audit_logs (
    school_id, actor_id, actor_role, action, entity_type, entity_id,
    before, after, ip, user_agent
  ) VALUES (
    v_school_id, v_actor_id, v_actor_role, v_action, v_entity_type, v_entity_id,
    v_before, v_after, v_ip, v_user_agent
  );

  RETURN NEW;
END;
$$;

-- Attach audit triggers to sensitive tables
CREATE TRIGGER audit_profiles
  AFTER INSERT OR UPDATE OR DELETE ON profiles
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_user_roles
  AFTER INSERT OR UPDATE OR DELETE ON user_roles
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_students
  AFTER INSERT OR UPDATE OR DELETE ON students
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_student_enrollments
  AFTER INSERT OR UPDATE OR DELETE ON student_enrollments
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_teacher_assignments
  AFTER INSERT OR UPDATE OR DELETE ON teacher_assignments
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_student_attendance
  AFTER INSERT OR UPDATE ON student_attendance
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_academic_structure
  AFTER INSERT OR UPDATE OR DELETE ON academic_years
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_academic_structure_terms
  AFTER INSERT OR UPDATE OR DELETE ON terms
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();

CREATE TRIGGER audit_academic_structure_sections
  AFTER INSERT OR UPDATE OR DELETE ON sections
  FOR EACH ROW EXECUTE FUNCTION private.audit_trigger_function();