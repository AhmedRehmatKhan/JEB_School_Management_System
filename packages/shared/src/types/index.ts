import type {
  UserRole,
  AccountStatus,
  EnrollmentStatus,
  AttendanceStatus,
  ClassLevel,
} from '../constants';

export interface BaseEntity {
  id: string;
  created_at: string;
  updated_at: string;
}

export interface School extends BaseEntity {
  name: string;
  code: string;
  timezone: string;
  currency: string;
}

export interface Campus extends BaseEntity {
  school_id: string;
  name: string;
  code: string;
  address: string | null;
  is_active: boolean;
}

export interface Profile extends BaseEntity {
  id: string;
  school_id: string;
  campus_id: string | null;
  username: string;
  full_name: string;
  phone: string | null;
  avatar_path: string | null;
  recovery_email: string | null;
  status: AccountStatus;
  must_change_password: boolean;
  last_login_at: string | null;
}

export interface UserRoleRow {
  id: string;
  user_id: string;
  role: UserRole;
  granted_by: string | null;
  granted_at: string;
}

export interface Permission {
  code: string;
  description: string;
  category: string;
}

export interface RolePermission {
  role: UserRole;
  permission_code: string;
}

export interface UserPermissionOverride {
  user_id: string;
  permission_code: string;
  effect: 'grant' | 'revoke';
}

export interface AuditLog {
  id: number;
  school_id: string | null;
  actor_id: string | null;
  actor_role: UserRole | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface AcademicYear extends BaseEntity {
  school_id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  status: 'planned' | 'active' | 'closed';
  is_current: boolean;
}

export interface Term extends BaseEntity {
  academic_year_id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  sequence: number;
}

export interface Class extends BaseEntity {
  school_id: string;
  name: string;
  level: ClassLevel;
}

export interface Section extends BaseEntity {
  class_id: string;
  academic_year_id: string;
  name: string;
  capacity: number;
  class_teacher_id: string | null;
}

export interface Subject extends BaseEntity {
  school_id: string;
  code: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

export interface TeacherAssignment extends BaseEntity {
  teacher_id: string;
  subject_id: string;
  section_id: string;
  academic_year_id: string;
}

export interface Student extends BaseEntity {
  school_id: string;
  campus_id: string;
  student_code: string;
  admission_no: string;
  full_name: string;
  dob: string;
  gender: 'male' | 'female' | 'other';
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  address: string | null;
  admission_date: string;
  status: 'active' | 'inactive' | 'withdrawn';
  profile_id: string | null;
}

export interface StudentEnrollment extends BaseEntity {
  student_id: string;
  academic_year_id: string;
  class_id: string;
  section_id: string;
  roll_number: number;
  status: EnrollmentStatus;
  enrolled_on: string;
  exited_on: string | null;
}

export interface Timetable extends BaseEntity {
  section_id: string;
  academic_year_id: string;
  day_of_week: number;
  period_no: number;
  subject_id: string;
  teacher_id: string;
  start_time: string;
  end_time: string;
  room: string | null;
}

export interface StudentAttendance extends BaseEntity {
  student_id: string;
  enrollment_id: string | null;
  attendance_date: string;
  period_no: number | null;
  status: AttendanceStatus;
  recorded_by: string;
  remarks: string | null;
}

export interface StaffAttendance extends BaseEntity {
  staff_id: string;
  attendance_date: string;
  status: 'present' | 'absent' | 'late' | 'leave' | 'holiday';
  check_in: string | null;
  check_out: string | null;
  remarks: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}

export interface JwtPayload {
  sub: string;
  email: string;
  role?: UserRole;
  school_id?: string;
  campus_id?: string | null;
  permissions?: string[];
  iat: number;
  exp: number;
}
