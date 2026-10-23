-- JEB OS Database Schema - Phase 0: Organization and Access Tables

-- Schools
CREATE TABLE schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  timezone text NOT NULL DEFAULT 'Asia/Karachi',
  currency char(3) NOT NULL DEFAULT 'PKR',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Campuses
CREATE TABLE campuses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text NOT NULL,
  address text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, code)
);

-- Profiles (1:1 with auth.users)
CREATE TABLE profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE RESTRICT,
  campus_id uuid REFERENCES campuses(id) ON DELETE SET NULL,
  username citext NOT NULL UNIQUE,
  full_name text NOT NULL,
  phone text,
  avatar_path text,
  recovery_email text,
  status account_status NOT NULL DEFAULT 'invited',
  must_change_password boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_username_format CHECK (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$')
);

-- User Roles (multi-role support with unique constraint per role)
CREATE TABLE user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  granted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  granted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- Permissions (reference data)
CREATE TABLE permissions (
  code text PRIMARY KEY,
  description text NOT NULL,
  category text NOT NULL
);

-- Role Permissions (many-to-many)
CREATE TABLE role_permissions (
  role user_role NOT NULL,
  permission_code text NOT NULL REFERENCES permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role, permission_code)
);

-- User Permission Overrides (grant/revoke specific permissions per user)
CREATE TABLE user_permission_overrides (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES permissions(code) ON DELETE CASCADE,
  effect text NOT NULL CHECK (effect IN ('grant', 'revoke')),
  PRIMARY KEY (user_id, permission_code)
);

-- Audit Logs (immutable, append-only)
CREATE TABLE audit_logs (
  id bigserial PRIMARY KEY,
  school_id uuid REFERENCES schools(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  actor_role user_role,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  before jsonb,
  after jsonb,
  ip inet,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_school_created ON audit_logs (school_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor ON audit_logs (actor_id, created_at DESC);
CREATE INDEX idx_audit_logs_entity ON audit_logs (entity_type, entity_id);

-- School Settings (key-value store for configurable defaults)
CREATE TABLE school_settings (
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  key text NOT NULL,
  value jsonb NOT NULL,
  PRIMARY KEY (school_id, key)
);

-- Updated at trigger function
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Apply updated_at triggers
CREATE TRIGGER set_updated_at_schools
  BEFORE UPDATE ON schools
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_campuses
  BEFORE UPDATE ON campuses
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_profiles
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();