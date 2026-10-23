export const APP_NAME = 'JEB OS';
export const ORG_NAME = 'JEB Schools & Colleges';
export const PARENT_ORG = 'JPSD';

export const DEFAULT_CURRENCY = 'PKR';
export const DEFAULT_TIMEZONE = 'Asia/Karachi';
export const MINOR_UNITS_PER_MAJOR = 100;

export const CLASS_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type ClassLevel = (typeof CLASS_LEVELS)[number];

export const USER_ROLES = ['admin', 'accountant', 'teacher', 'student'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USERNAME_SUFFIX_BY_ROLE: Record<UserRole, string> = {
  admin: '.jeb',
  accountant: '.acc',
  teacher: '.teach',
  student: '.study',
};

export const ACCOUNT_STATUS = ['invited', 'active', 'suspended', 'archived'] as const;
export type AccountStatus = (typeof ACCOUNT_STATUS)[number];

export const GENDERS = ['male', 'female', 'other'] as const;
export type Gender = (typeof GENDERS)[number];

export const STUDENT_STATUSES = ['active', 'inactive', 'withdrawn'] as const;
export type StudentStatus = (typeof STUDENT_STATUSES)[number];

export const ENROLLMENT_STATUS = [
  'active',
  'promoted',
  'transferred',
  'withdrawn',
  'graduated',
] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUS)[number];

export const ATTENDANCE_STATUS = ['present', 'absent', 'late', 'approved_leave'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUS)[number];

export const PAYMENT_STATUS = ['pending', 'verified', 'rejected', 'refunded'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUS)[number];

export const PAYMENT_METHODS = [
  'cash',
  'bank_transfer',
  'jazzcash',
  'easypaisa',
  'cheque',
  'card',
  'other',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  bank_transfer: 'Bank transfer',
  jazzcash: 'JazzCash',
  easypaisa: 'Easypaisa',
  cheque: 'Cheque',
  card: 'Card',
  other: 'Other',
};

export const INVOICE_STATUS = ['draft', 'issued', 'paid', 'overdue', 'cancelled'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUS)[number];

export const ASSESSMENT_TYPES = ['quiz', 'exam', 'assignment'] as const;
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];

export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  quiz: 'Quiz',
  exam: 'Exam',
  assignment: 'Assignment',
};

export const QUESTION_TYPES = ['multiple_choice', 'true_false', 'short_answer'] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const SYNTHETIC_EMAIL_DOMAIN = 'jeb.internal';

export const USERNAME_REGEX = /^[a-z0-9][a-z0-9._-]{2,29}$/;
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;
export const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30;

export const PAGINATION_DEFAULT_LIMIT = 25;
export const PAGINATION_MAX_LIMIT = 100;

export const RESERVED_USERNAMES = new Set([
  'admin',
  'root',
  'system',
  'api',
  'www',
  'mail',
  'ftp',
  'admin',
  'accountant',
  'teacher',
  'student',
  'principal',
  'support',
  'help',
  'info',
  'contact',
  'about',
  'privacy',
  'terms',
  'login',
  'logout',
  'register',
  'signup',
  'signin',
  'password',
  'reset',
  'verify',
  'dashboard',
  'admin',
  'settings',
  'profile',
  'jeb',
  'jpsd',
  'jeb-os',
]);

export const ROLE_HIERARCHY: Record<UserRole, number> = {
  admin: 100,
  accountant: 50,
  teacher: 30,
  student: 10,
};
