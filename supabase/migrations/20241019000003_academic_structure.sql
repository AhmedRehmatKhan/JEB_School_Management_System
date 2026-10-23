-- JEB OS Database Schema - Phase 1: Academic Structure

-- Academic Years
CREATE TABLE academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  status academic_year_status NOT NULL DEFAULT 'planned',
  is_current boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, name),
  CONSTRAINT valid_date_range CHECK (ends_on > starts_on)
);

CREATE UNIQUE INDEX one_current_academic_year_per_school
  ON academic_years (school_id)
  WHERE is_current = true;

-- Terms
CREATE TABLE terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  sequence smallint NOT NULL,
  status term_status NOT NULL DEFAULT 'planned',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (academic_year_id, sequence),
  UNIQUE (academic_year_id, name),
  CONSTRAINT valid_term_dates CHECK (ends_on > starts_on)
);

-- Classes (Grade Levels)
CREATE TABLE classes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  level smallint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, level),
  CONSTRAINT valid_class_level CHECK (level BETWEEN 1 AND 12)
);

-- Sections
CREATE TABLE sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  capacity smallint NOT NULL DEFAULT 30,
  class_teacher_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (class_id, academic_year_id, name)
);

CREATE INDEX idx_sections_class_year ON sections (class_id, academic_year_id);
CREATE INDEX idx_sections_teacher ON sections (class_teacher_id);

-- Subjects
CREATE TABLE subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, code)
);

-- Teacher Assignments
CREATE TABLE teacher_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, subject_id, section_id, academic_year_id)
);

CREATE INDEX idx_teacher_assignments_teacher_year ON teacher_assignments (teacher_id, academic_year_id);
CREATE INDEX idx_teacher_assignments_section ON teacher_assignments (section_id, academic_year_id);

-- Students (permanent identity)
CREATE TABLE students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  campus_id uuid REFERENCES campuses(id) ON DELETE SET NULL,
  student_code text NOT NULL,
  admission_no text NOT NULL,
  full_name text NOT NULL,
  dob date,
  gender gender_type,
  guardian_name text,
  guardian_phone text,
  guardian_email text,
  address text,
  admission_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'withdrawn')),
  profile_id uuid UNIQUE REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (school_id, student_code),
  UNIQUE (school_id, admission_no)
);

CREATE INDEX idx_students_school_status ON students (school_id, status);
CREATE INDEX idx_students_profile ON students (profile_id);

-- Student Enrollments (history preserved)
CREATE TABLE student_enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  roll_number smallint NOT NULL,
  status enrollment_status NOT NULL DEFAULT 'active',
  enrolled_on date NOT NULL DEFAULT CURRENT_DATE,
  exited_on date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, academic_year_id) DEFERRABLE INITIALLY DEFERRED,
  UNIQUE (section_id, academic_year_id, roll_number) DEFERRABLE INITIALLY DEFERRED,
  CONSTRAINT valid_roll_number CHECK (roll_number > 0)
);

CREATE INDEX idx_enrollments_student_year ON student_enrollments (student_id, academic_year_id);
CREATE INDEX idx_enrollments_section_year ON student_enrollments (section_id, academic_year_id);

-- Timetables
CREATE TABLE timetables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES sections(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  day_of_week smallint NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  period_no smallint NOT NULL CHECK (period_no > 0),
  subject_id uuid NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  start_time time NOT NULL,
  end_time time NOT NULL,
  room text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (section_id, academic_year_id, day_of_week, period_no),
  CONSTRAINT valid_time_range CHECK (end_time > start_time)
);

CREATE INDEX idx_timetables_section_year ON timetables (section_id, academic_year_id);
CREATE INDEX idx_timetables_teacher ON timetables (teacher_id, academic_year_id);

-- Apply updated_at triggers
CREATE TRIGGER set_updated_at_academic_years
  BEFORE UPDATE ON academic_years
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_terms
  BEFORE UPDATE ON terms
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_classes
  BEFORE UPDATE ON classes
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_sections
  BEFORE UPDATE ON sections
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_subjects
  BEFORE UPDATE ON subjects
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_students
  BEFORE UPDATE ON students
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER set_updated_at_student_enrollments
  BEFORE UPDATE ON student_enrollments
  FOR EACH ROW EXECUTE FUNCTION handle_updated_at();