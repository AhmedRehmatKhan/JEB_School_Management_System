-- JEB OS Seed Data
-- Idempotent reference data + school structure. No user accounts are seeded here.
-- Create the first admin via scripts/bootstrap-admin.mjs (service role key required).

-- School
INSERT INTO schools (id, name, code, timezone, currency)
VALUES ('00000000-0000-0000-0000-000000000001', 'JEB Schools & Colleges', 'JEB', 'Asia/Karachi', 'PKR')
ON CONFLICT (code) DO NOTHING;

-- Campus
INSERT INTO campuses (id, school_id, name, code, address, is_active)
VALUES (
  '00000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000001',
  'Main Campus', 'MAIN', 'Pakistan', true
)
ON CONFLICT (school_id, code) DO NOTHING;

-- Permissions (mirrors packages/shared/src/permissions/index.ts)
INSERT INTO permissions (code, description, category) VALUES
  ('school.manage', 'Manage school settings', 'school'),
  ('users.read', 'View users', 'users'),
  ('users.create', 'Create new users', 'users'),
  ('users.update', 'Update user profiles', 'users'),
  ('users.delete', 'Delete users', 'users'),
  ('users.manage_roles', 'Assign/remove roles', 'users'),
  ('users.reset_password', 'Reset user passwords', 'users'),
  ('users.suspend', 'Suspend/reactivate accounts', 'users'),
  ('students.read', 'View student records', 'students'),
  ('students.create', 'Register new students', 'students'),
  ('students.update', 'Update student records', 'students'),
  ('students.promote', 'Promote students between classes', 'students'),
  ('students.delete', 'Remove student records', 'students'),
  ('staff.read', 'View staff records', 'staff'),
  ('staff.create', 'Create staff records', 'staff'),
  ('staff.update', 'Update staff records', 'staff'),
  ('staff.delete', 'Remove staff records', 'staff'),
  ('academics.manage', 'Manage academic structure', 'academics'),
  ('academics.read', 'View academic structure', 'academics'),
  ('attendance.student.record', 'Record student attendance', 'attendance'),
  ('attendance.student.read', 'View student attendance', 'attendance'),
  ('attendance.student.correct', 'Correct student attendance', 'attendance'),
  ('attendance.staff.read', 'View staff attendance', 'attendance'),
  ('attendance.staff.manage', 'Manage staff attendance', 'attendance'),
  ('fees.read', 'View fee records', 'fees'),
  ('fees.manage', 'Manage fee structures and invoices', 'fees'),
  ('payments.verify', 'Verify payments', 'fees'),
  ('discounts.manage', 'Manage discounts and scholarships', 'fees'),
  ('receipts.generate', 'Generate receipts', 'fees'),
  ('payroll.read', 'View payroll records', 'payroll'),
  ('payroll.manage', 'Manage payroll records', 'payroll'),
  ('payroll.approve', 'Approve payroll', 'payroll'),
  ('learning.publish', 'Publish learning resources', 'learning'),
  ('learning.read', 'Access learning resources', 'learning'),
  ('assessments.create', 'Create assessments', 'assessments'),
  ('assessments.grade', 'Grade submissions', 'assessments'),
  ('assessments.take', 'Take assessments', 'assessments'),
  ('results.release', 'Release results', 'assessments'),
  ('results.read', 'View results', 'assessments'),
  ('documents.create', 'Create documents', 'documents'),
  ('documents.read', 'Read documents', 'documents'),
  ('documents.manage', 'Manage documents', 'documents'),
  ('live.create', 'Create live sessions', 'live'),
  ('live.join', 'Join live sessions', 'live'),
  ('live.manage', 'Manage live sessions', 'live'),
  ('groups.create', 'Create study groups', 'groups'),
  ('groups.read', 'View study groups', 'groups'),
  ('groups.manage', 'Manage study groups', 'groups'),
  ('groups.message', 'Send messages in groups', 'groups'),
  ('groups.moderate', 'Moderate group content', 'groups'),
  ('events.create', 'Create events', 'events'),
  ('announcements.publish', 'Publish announcements', 'events'),
  ('notifications.send', 'Send notifications', 'events'),
  ('recruitment.read', 'View recruitment data', 'recruitment'),
  ('recruitment.manage', 'Manage recruitment', 'recruitment'),
  ('recruitment.evaluate', 'Evaluate candidates', 'recruitment'),
  ('reports.academic', 'View academic reports', 'reports'),
  ('reports.financial', 'View financial reports', 'reports'),
  ('reports.attendance', 'View attendance reports', 'reports'),
  ('reports.staff', 'View staff reports', 'reports'),
  ('audit.read', 'View audit logs', 'audit'),
  ('settings.manage', 'Manage system settings', 'settings')
ON CONFLICT (code) DO UPDATE
  SET description = EXCLUDED.description, category = EXCLUDED.category;

-- Role Permissions: admin gets everything
INSERT INTO role_permissions (role, permission_code)
SELECT 'admin', code FROM permissions
ON CONFLICT DO NOTHING;

-- Accountant
INSERT INTO role_permissions (role, permission_code) VALUES
  ('accountant', 'school.manage'),
  ('accountant', 'users.read'),
  ('accountant', 'users.create'),
  ('accountant', 'users.update'),
  ('accountant', 'users.reset_password'),
  ('accountant', 'students.read'),
  ('accountant', 'students.create'),
  ('accountant', 'students.update'),
  ('accountant', 'staff.read'),
  ('accountant', 'academics.read'),
  ('accountant', 'attendance.student.read'),
  ('accountant', 'attendance.staff.read'),
  ('accountant', 'fees.read'),
  ('accountant', 'fees.manage'),
  ('accountant', 'payments.verify'),
  ('accountant', 'discounts.manage'),
  ('accountant', 'receipts.generate'),
  ('accountant', 'payroll.read'),
  ('accountant', 'payroll.manage'),
  ('accountant', 'reports.financial'),
  ('accountant', 'reports.attendance')
ON CONFLICT DO NOTHING;

-- Teacher
INSERT INTO role_permissions (role, permission_code) VALUES
  ('teacher', 'students.read'),
  ('teacher', 'academics.read'),
  ('teacher', 'attendance.student.record'),
  ('teacher', 'attendance.student.read'),
  ('teacher', 'attendance.student.correct'),
  ('teacher', 'learning.publish'),
  ('teacher', 'learning.read'),
  ('teacher', 'assessments.create'),
  ('teacher', 'assessments.grade'),
  ('teacher', 'results.release'),
  ('teacher', 'results.read'),
  ('teacher', 'documents.create'),
  ('teacher', 'documents.read'),
  ('teacher', 'documents.manage'),
  ('teacher', 'live.create'),
  ('teacher', 'live.join'),
  ('teacher', 'live.manage'),
  ('teacher', 'groups.create'),
  ('teacher', 'groups.read'),
  ('teacher', 'groups.manage'),
  ('teacher', 'groups.message'),
  ('teacher', 'groups.moderate'),
  ('teacher', 'announcements.publish'),
  ('teacher', 'reports.academic')
ON CONFLICT DO NOTHING;

-- Student
INSERT INTO role_permissions (role, permission_code) VALUES
  ('student', 'students.read'),
  ('student', 'academics.read'),
  ('student', 'attendance.student.read'),
  ('student', 'fees.read'),
  ('student', 'learning.read'),
  ('student', 'assessments.take'),
  ('student', 'results.read'),
  ('student', 'documents.read'),
  ('student', 'live.join'),
  ('student', 'groups.read'),
  ('student', 'groups.message')
ON CONFLICT DO NOTHING;

-- Academic Year 2026-27 (current)
INSERT INTO academic_years (id, school_id, name, starts_on, ends_on, status, is_current)
VALUES (
  '00000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000001',
  '2026-2027', '2026-08-01', '2027-05-31', 'active', true
)
ON CONFLICT (school_id, name) DO NOTHING;

-- Terms
INSERT INTO terms (academic_year_id, name, starts_on, ends_on, sequence, status) VALUES
  ('00000000-0000-0000-0000-000000000003', 'Term 1', '2026-08-01', '2026-12-15', 1, 'active'),
  ('00000000-0000-0000-0000-000000000003', 'Term 2', '2026-12-16', '2027-05-31', 2, 'planned')
ON CONFLICT (academic_year_id, sequence) DO NOTHING;

-- Classes 1-10
INSERT INTO classes (school_id, name, level)
SELECT
  '00000000-0000-0000-0000-000000000001',
  'Class ' || level,
  level
FROM generate_series(1, 10) AS level
ON CONFLICT (school_id, level) DO NOTHING;

-- Sections A for each class, current academic year
INSERT INTO sections (class_id, academic_year_id, name, capacity)
SELECT c.id, '00000000-0000-0000-0000-000000000003', 'A', 30
FROM classes c
WHERE c.school_id = '00000000-0000-0000-0000-000000000001'
ON CONFLICT (class_id, academic_year_id, name) DO NOTHING;

-- Core subjects
INSERT INTO subjects (school_id, code, name, description) VALUES
  ('00000000-0000-0000-0000-000000000001', 'ENG', 'English', 'English language and literature'),
  ('00000000-0000-0000-0000-000000000001', 'URD', 'Urdu', 'Urdu language'),
  ('00000000-0000-0000-0000-000000000001', 'MATH', 'Mathematics', 'Mathematics'),
  ('00000000-0000-0000-0000-000000000001', 'SCI', 'Science', 'General science'),
  ('00000000-0000-0000-0000-000000000001', 'ISL', 'Islamiat', 'Islamic studies'),
  ('00000000-0000-0000-0000-000000000001', 'SST', 'Social Studies', 'Social studies'),
  ('00000000-0000-0000-0000-000000000001', 'COMP', 'Computer Science', 'Computer science')
ON CONFLICT (school_id, code) DO NOTHING;

-- Default school settings
INSERT INTO school_settings (school_id, key, value) VALUES
  ('00000000-0000-0000-0000-000000000001', 'attendance_mode', '"daily"'::jsonb),
  ('00000000-0000-0000-0000-000000000001', 'grading_scale', '"percentage"'::jsonb),
  ('00000000-0000-0000-0000-000000000001', 'late_fee_enabled', 'false'::jsonb)
ON CONFLICT (school_id, key) DO NOTHING;