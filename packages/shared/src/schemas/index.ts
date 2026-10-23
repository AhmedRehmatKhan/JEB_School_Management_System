import { z } from 'zod';
import {
  USERNAME_REGEX,
  USERNAME_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  RESERVED_USERNAMES,
  USER_ROLES,
  USERNAME_SUFFIX_BY_ROLE,
  ACCOUNT_STATUS,
  GENDERS,
  STUDENT_STATUSES,
  ENROLLMENT_STATUS,
  ATTENDANCE_STATUS,
  PAYMENT_METHODS,
  ASSESSMENT_TYPES,
} from '../constants';

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(USERNAME_MIN_LENGTH, `Username must be at least ${USERNAME_MIN_LENGTH} characters`)
  .max(USERNAME_MAX_LENGTH, `Username must be at most ${USERNAME_MAX_LENGTH} characters`)
  .regex(
    USERNAME_REGEX,
    'Username can only contain lowercase letters, numbers, dots, underscores, and hyphens'
  )
  .refine((val) => !RESERVED_USERNAMES.has(val), 'This username is reserved');

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain at least one special character');

export const emailSchema = z.string().email('Invalid email address').toLowerCase();

export const loginSchema = z.object({
  username: usernameSchema,
  password: z.string().min(1, 'Password is required'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const profileUpdateSchema = z.object({
  fullName: z.string().min(1, 'Full name is required').max(100),
  phone: z
    .string()
    .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number')
    .optional()
    .or(z.literal('')),
  recoveryEmail: emailSchema.optional().or(z.literal('')),
});

export const createUserSchema = z
  .object({
    username: usernameSchema,
    fullName: z.string().min(1, 'Full name is required').max(100),
    role: z.enum(USER_ROLES),
    campusId: z.string().uuid().optional().or(z.literal('')),
    phone: z
      .string()
      .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number')
      .optional()
      .or(z.literal('')),
    recoveryEmail: emailSchema.optional().or(z.literal('')),
    temporaryPassword: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const suffix = USERNAME_SUFFIX_BY_ROLE[data.role];
    if (!data.username.endsWith(suffix)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['username'],
        message: `${data.role} usernames must end with ${suffix}`,
      });
    }
  });

export const updateUserStatusSchema = z.object({
  status: z.enum(ACCOUNT_STATUS),
});

export const resetPasswordSchema = z.object({
  temporaryPassword: z.string().optional(),
});

export const classLevelSchema = z.number().int().min(1).max(10);

export const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD format');

const optionalPhoneSchema = z
  .string()
  .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number')
  .optional()
  .or(z.literal(''));

const optionalTextSchema = (max: number) => z.string().trim().max(max).optional().or(z.literal(''));

// ---------- Students ----------

export const studentCreateSchema = z.object({
  campusId: z.string().uuid().optional().or(z.literal('')),
  fullName: z.string().trim().min(1, 'Full name is required').max(120),
  gender: z.enum(GENDERS).optional().or(z.literal('')),
  dob: dateStringSchema.optional().or(z.literal('')),
  guardianName: optionalTextSchema(120),
  guardianPhone: optionalPhoneSchema,
  guardianEmail: emailSchema.optional().or(z.literal('')),
  address: optionalTextSchema(300),
  studentCode: z.string().trim().max(20).optional().or(z.literal('')),
  admissionNo: z.string().trim().max(20).optional().or(z.literal('')),
  admissionDate: dateStringSchema.optional().or(z.literal('')),
  enrollment: z
    .object({
      academicYearId: z.string().uuid(),
      classId: z.string().uuid(),
      sectionId: z.string().uuid(),
      rollNumber: z.coerce.number().int().positive().max(999),
    })
    .optional(),
  account: z
    .object({
      username: usernameSchema.refine(
        (username) => username.endsWith(USERNAME_SUFFIX_BY_ROLE.student),
        `Student usernames must end with ${USERNAME_SUFFIX_BY_ROLE.student}`
      ),
    })
    .optional(),
});

export const studentUpdateSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required').max(120),
  gender: z.enum(GENDERS).optional().or(z.literal('')),
  dob: dateStringSchema.optional().or(z.literal('')),
  guardianName: optionalTextSchema(120),
  guardianPhone: optionalPhoneSchema,
  guardianEmail: emailSchema.optional().or(z.literal('')),
  address: optionalTextSchema(300),
  status: z.enum(STUDENT_STATUSES),
});

export const enrollmentCreateSchema = z.object({
  academicYearId: z.string().uuid(),
  classId: z.string().uuid(),
  sectionId: z.string().uuid(),
  rollNumber: z.coerce.number().int().positive().max(999),
});

export const enrollmentStatusUpdateSchema = z.object({
  status: z.enum(ENROLLMENT_STATUS),
});

// ---------- Attendance ----------

export const attendanceMarkSchema = z.object({
  sectionId: z.string().uuid(),
  date: dateStringSchema,
  entries: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        status: z.enum(ATTENDANCE_STATUS),
        remarks: optionalTextSchema(200),
      })
    )
    .min(1, 'No attendance entries were provided')
    .max(200),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(25),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  search: z.string().optional(),
});

// ---------- Fees ----------

const amountPaisaSchema = z.coerce
  .number()
  .int('Amount must be a whole number of paisa')
  .min(0)
  .max(100_000_000_000);

export const feeStructureCreateSchema = z.object({
  academicYearId: z.string().uuid(),
  classId: z.string().uuid(),
  name: z.string().trim().min(1, 'Name is required').max(80),
  amountPaisa: amountPaisaSchema,
});

export const feeStructureUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  amountPaisa: amountPaisaSchema,
  isActive: z.boolean(),
});

export const invoiceCreateSchema = z
  .object({
    studentId: z.string().uuid(),
    academicYearId: z.string().uuid().optional().or(z.literal('')),
    title: z.string().trim().min(1, 'Title is required').max(120),
    amountPaisa: amountPaisaSchema.min(1, 'Amount must be greater than zero'),
    discountPaisa: amountPaisaSchema.default(0),
    dueDate: dateStringSchema,
    notes: optionalTextSchema(300),
  })
  .refine((data) => data.discountPaisa <= data.amountPaisa, {
    message: 'Discount cannot exceed the invoice amount',
    path: ['discountPaisa'],
  });

export const invoiceUpdateSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(120),
    amountPaisa: amountPaisaSchema.min(1, 'Amount must be greater than zero'),
    discountPaisa: amountPaisaSchema.default(0),
    dueDate: dateStringSchema,
    status: z.enum(['issued', 'cancelled']),
    notes: optionalTextSchema(300),
  })
  .refine((data) => data.discountPaisa <= data.amountPaisa, {
    message: 'Discount cannot exceed the invoice amount',
    path: ['discountPaisa'],
  });

export const paymentRecordSchema = z.object({
  amountPaisa: amountPaisaSchema.min(1, 'Amount must be greater than zero'),
  method: z.enum(PAYMENT_METHODS),
  reference: optionalTextSchema(80),
  paidAt: dateStringSchema.optional().or(z.literal('')),
  notes: optionalTextSchema(300),
});

// ---------- Assessments ----------

export const assessmentCreateSchema = z.object({
  sectionId: z.string().uuid(),
  subjectId: z.string().uuid(),
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: optionalTextSchema(300),
  type: z.enum(ASSESSMENT_TYPES),
  totalMarks: z.coerce
    .number()
    .int('Total marks must be a whole number')
    .min(1, 'Total marks must be at least 1')
    .max(1000, 'Total marks must be at most 1000'),
  assessmentDate: dateStringSchema,
  isPublished: z.boolean().default(false),
});

export const assessmentUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: optionalTextSchema(300),
  totalMarks: z.coerce
    .number()
    .int('Total marks must be a whole number')
    .min(1, 'Total marks must be at least 1')
    .max(1000, 'Total marks must be at most 1000'),
  assessmentDate: dateStringSchema,
  isPublished: z.boolean(),
});

export const assessmentResultsSaveSchema = z.object({
  results: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        marksObtained: z
          .union([z.coerce.number().min(0, 'Marks cannot be negative').max(100000), z.null()])
          .transform((value) => value),
        remarks: optionalTextSchema(200),
      })
    )
    .min(1, 'No results were provided')
    .max(200),
});

// ---------- Learning resources ----------

export const learningResourceCreateSchema = z.object({
  classId: z.string().uuid().optional().or(z.literal('')),
  subjectId: z.string().uuid().optional().or(z.literal('')),
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: optionalTextSchema(300),
  filePath: z.string().trim().min(1, 'File path is required').max(500),
  fileName: z.string().trim().min(1, 'File name is required').max(255),
  fileSize: z.coerce.number().int().min(0).max(104_857_600),
  mimeType: z.string().trim().max(120).optional().or(z.literal('')),
  isPublished: z.boolean().default(false),
});

export const learningResourceUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: optionalTextSchema(300),
  subjectId: z.string().uuid().optional().or(z.literal('')),
  isPublished: z.boolean(),
});

// ---------- Announcements ----------

export const announcementCreateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  body: z.string().trim().min(1, 'Message is required').max(2000),
  classId: z.string().uuid().optional().or(z.literal('')),
  sectionId: z.string().uuid().optional().or(z.literal('')),
  expiresAt: dateStringSchema.optional().or(z.literal('')),
  isPublished: z.boolean().default(false),
});

export const announcementUpdateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  body: z.string().trim().min(1, 'Message is required').max(2000),
  classId: z.string().uuid().optional().or(z.literal('')),
  sectionId: z.string().uuid().optional().or(z.literal('')),
  expiresAt: dateStringSchema.optional().or(z.literal('')),
  isPublished: z.boolean(),
});

// ---------- Academic structure ----------

export const academicClassCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  level: z.coerce.number().int().min(1).max(12),
});

export const academicClassUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
});

export const sectionCreateSchema = z.object({
  campusId: z.string().uuid().optional().or(z.literal('')),
  classId: z.string().uuid('Choose a class'),
  name: z.string().trim().min(1, 'Name is required').max(20),
  capacity: z.coerce.number().int().min(1).max(100),
  classTeacherId: z.string().uuid().optional().or(z.literal('')),
});

export const sectionUpdateSchema = z.object({
  campusId: z.string().uuid().optional().or(z.literal('')),
  name: z.string().trim().min(1, 'Name is required').max(20),
  capacity: z.coerce.number().int().min(1).max(100),
  classTeacherId: z.string().uuid().optional().or(z.literal('')),
});

export const subjectCreateSchema = z.object({
  code: z.string().trim().min(1, 'Code is required').max(20),
  name: z.string().trim().min(1, 'Name is required').max(80),
  description: optionalTextSchema(200),
});

export const subjectUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  description: optionalTextSchema(200),
  isActive: z.boolean().default(true),
});

// ---------- Payroll ----------

const paisaSchema = z.coerce.number().int().min(0).max(1_000_000_000);

export const salaryProfileUpsertSchema = z.object({
  userId: z.string().uuid('Choose a staff member'),
  basicPaisa: paisaSchema.refine((value) => value > 0, 'Basic salary must be greater than zero'),
  allowancesPaisa: paisaSchema.default(0),
  effectiveOn: dateStringSchema.optional().or(z.literal('')),
  notes: optionalTextSchema(200),
});

export const salaryProfileActiveSchema = z.object({
  isActive: z.boolean(),
});

export const payrollRunCreateSchema = z.object({
  periodYear: z.coerce.number().int().min(2020).max(2100),
  periodMonth: z.coerce.number().int().min(1).max(12),
  note: optionalTextSchema(200),
});

export const payslipUpdateSchema = z.object({
  deductionsPaisa: paisaSchema,
  note: optionalTextSchema(200),
});

// ---------- Recruitment ----------

const employmentTypeSchema = z.enum(['full_time', 'part_time', 'contract', 'internship']);

const applicantStageSchema = z.enum([
  'applied',
  'shortlisted',
  'interviewed',
  'offered',
  'hired',
  'rejected',
]);

export const jobPostingCreateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  department: optionalTextSchema(80),
  employmentType: employmentTypeSchema.default('full_time'),
  description: z.string().trim().min(1, 'Description is required').max(2000),
  requirements: optionalTextSchema(2000),
  positions: z.coerce.number().int().min(1).max(99).default(1),
  closesOn: dateStringSchema.optional().or(z.literal('')),
});

export const jobPostingUpdateSchema = jobPostingCreateSchema.extend({
  status: z.enum(['open', 'closed']).default('open'),
});

export const applicantCreateSchema = z.object({
  postingId: z.string().uuid('Choose a job posting'),
  fullName: z.string().trim().min(1, 'Name is required').max(120),
  email: emailSchema.optional().or(z.literal('')),
  phone: optionalPhoneSchema,
  notes: optionalTextSchema(500),
});

export const applicantUpdateSchema = z.object({
  stage: applicantStageSchema,
  rating: z.union([z.coerce.number().int().min(1).max(5), z.literal('')]).optional(),
  notes: optionalTextSchema(1000),
});

// ---------- Groups ----------

export const studyGroupCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  description: optionalTextSchema(300),
  subjectId: z.string().uuid().optional().or(z.literal('')),
  sectionId: z.string().uuid().optional().or(z.literal('')),
  memberIds: z.array(z.string().uuid()).max(100).optional().default([]),
});

export const studyGroupUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  description: optionalTextSchema(300),
  subjectId: z.string().uuid().optional().or(z.literal('')),
  sectionId: z.string().uuid().optional().or(z.literal('')),
  isArchived: z.boolean().default(false),
});

export const groupMemberAddSchema = z.object({
  userIds: z.array(z.string().uuid('Choose a member')).min(1, 'Choose at least one member').max(50),
});

export const groupMessageCreateSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty').max(1000),
});

// ---------- Live classes ----------

const dateTimeLocalSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, 'Choose a valid date and time');

const liveSessionStatusSchema = z.enum(['scheduled', 'live', 'ended', 'cancelled']);

export const liveSessionCreateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: optionalTextSchema(500),
  sectionId: z.string().uuid().optional().or(z.literal('')),
  subjectId: z.string().uuid().optional().or(z.literal('')),
  joinUrl: z
    .string()
    .trim()
    .url('Enter a valid link')
    .refine((value) => /^https?:\/\//i.test(value), 'Link must start with http:// or https://'),
  scheduledStart: dateTimeLocalSchema,
  scheduledEnd: z.string().trim().optional().or(z.literal('')),
  status: liveSessionStatusSchema.default('scheduled'),
});

export const liveSessionUpdateSchema = liveSessionCreateSchema.extend({
  status: liveSessionStatusSchema,
});

export type Username = z.infer<typeof usernameSchema>;
export type Password = z.infer<typeof passwordSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type PaginationParams = z.infer<typeof paginationSchema>;
export type StudentCreateInput = z.infer<typeof studentCreateSchema>;
export type StudentUpdateInput = z.infer<typeof studentUpdateSchema>;
export type EnrollmentCreateInput = z.infer<typeof enrollmentCreateSchema>;
export type EnrollmentStatusUpdateInput = z.infer<typeof enrollmentStatusUpdateSchema>;
export type AttendanceMarkInput = z.infer<typeof attendanceMarkSchema>;
export type FeeStructureCreateInput = z.infer<typeof feeStructureCreateSchema>;
export type FeeStructureUpdateInput = z.infer<typeof feeStructureUpdateSchema>;
export type InvoiceCreateInput = z.infer<typeof invoiceCreateSchema>;
export type InvoiceUpdateInput = z.infer<typeof invoiceUpdateSchema>;
export type PaymentRecordInput = z.infer<typeof paymentRecordSchema>;
export type AssessmentCreateInput = z.infer<typeof assessmentCreateSchema>;
export type AssessmentUpdateInput = z.infer<typeof assessmentUpdateSchema>;
export type AssessmentResultsSaveInput = z.infer<typeof assessmentResultsSaveSchema>;
export type LearningResourceCreateInput = z.infer<typeof learningResourceCreateSchema>;
export type LearningResourceUpdateInput = z.infer<typeof learningResourceUpdateSchema>;
export type AnnouncementCreateInput = z.infer<typeof announcementCreateSchema>;
export type AnnouncementUpdateInput = z.infer<typeof announcementUpdateSchema>;
export type AcademicClassCreateInput = z.infer<typeof academicClassCreateSchema>;
export type AcademicClassUpdateInput = z.infer<typeof academicClassUpdateSchema>;
export type SectionCreateInput = z.infer<typeof sectionCreateSchema>;
export type SectionUpdateInput = z.infer<typeof sectionUpdateSchema>;
export type SubjectCreateInput = z.infer<typeof subjectCreateSchema>;
export type SubjectUpdateInput = z.infer<typeof subjectUpdateSchema>;
export type SalaryProfileUpsertInput = z.infer<typeof salaryProfileUpsertSchema>;
export type SalaryProfileActiveInput = z.infer<typeof salaryProfileActiveSchema>;
export type PayrollRunCreateInput = z.infer<typeof payrollRunCreateSchema>;
export type PayslipUpdateInput = z.infer<typeof payslipUpdateSchema>;
export type EmploymentType = z.infer<typeof employmentTypeSchema>;
export type ApplicantStage = z.infer<typeof applicantStageSchema>;
export type JobPostingCreateInput = z.infer<typeof jobPostingCreateSchema>;
export type JobPostingUpdateInput = z.infer<typeof jobPostingUpdateSchema>;
export type ApplicantCreateInput = z.infer<typeof applicantCreateSchema>;
export type ApplicantUpdateInput = z.infer<typeof applicantUpdateSchema>;
export type StudyGroupCreateInput = z.infer<typeof studyGroupCreateSchema>;
export type StudyGroupUpdateInput = z.infer<typeof studyGroupUpdateSchema>;
export type GroupMemberAddInput = z.infer<typeof groupMemberAddSchema>;
export type GroupMessageCreateInput = z.infer<typeof groupMessageCreateSchema>;
export type LiveSessionStatus = z.infer<typeof liveSessionStatusSchema>;
export type LiveSessionCreateInput = z.infer<typeof liveSessionCreateSchema>;
export type LiveSessionUpdateInput = z.infer<typeof liveSessionUpdateSchema>;
