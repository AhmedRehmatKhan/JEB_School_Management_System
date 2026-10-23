-- JEB OS Database Schema - Phase 1: Attendance Tables

-- Student Attendance (daily + optional period)
CREATE TABLE student_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  enrollment_id uuid REFERENCES student_enrollments(id) ON DELETE SET NULL,
  attendance_date date NOT NULL,
  period_no smallint,
  status attendance_status NOT NULL,
  recorded_by uuid NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  remarks text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX student_attendance_unique_slot
  ON student_attendance (student_id, attendance_date, COALESCE(period_no, 0));

CREATE INDEX idx_student_attendance_student_date ON student_attendance (student_id, attendance_date DESC);
CREATE INDEX idx_student_attendance_enrollment_date ON student_attendance (enrollment_id, attendance_date DESC);
CREATE INDEX idx_student_attendance_date_status ON student_attendance (attendance_date, status);

-- Staff Attendance
CREATE TABLE staff_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  attendance_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'late', 'leave', 'holiday')),
  check_in time,
  check_out time,
  remarks text,
  recorded_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_id, attendance_date)
);

CREATE INDEX idx_staff_attendance_staff_date ON staff_attendance (staff_id, attendance_date DESC);
CREATE INDEX idx_staff_attendance_date ON staff_attendance (attendance_date);

-- Apply updated_at triggers
CREATE TRIGGER set_updated_at_student_attendance
  BEFORE UPDATE ON student_attendance
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_staff_attendance
  BEFORE UPDATE ON staff_attendance
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();