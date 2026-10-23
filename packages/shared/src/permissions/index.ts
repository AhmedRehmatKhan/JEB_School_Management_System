import type { UserRole } from '../constants';

export const PERMISSIONS = {
  // School/Org
  'school.manage': { description: 'Manage school settings', category: 'school' },

  // Users & Roles
  'users.read': { description: 'View users', category: 'users' },
  'users.create': { description: 'Create new users', category: 'users' },
  'users.update': { description: 'Update user profiles', category: 'users' },
  'users.delete': { description: 'Delete users', category: 'users' },
  'users.manage_roles': { description: 'Assign/remove roles', category: 'users' },
  'users.reset_password': { description: 'Reset user passwords', category: 'users' },
  'users.suspend': { description: 'Suspend/reactivate accounts', category: 'users' },

  // Students
  'students.read': { description: 'View student records', category: 'students' },
  'students.create': { description: 'Register new students', category: 'students' },
  'students.update': { description: 'Update student records', category: 'students' },
  'students.promote': { description: 'Promote students between classes', category: 'students' },
  'students.delete': { description: 'Remove student records', category: 'students' },

  // Staff
  'staff.read': { description: 'View staff records', category: 'staff' },
  'staff.create': { description: 'Create staff records', category: 'staff' },
  'staff.update': { description: 'Update staff records', category: 'staff' },
  'staff.delete': { description: 'Remove staff records', category: 'staff' },

  // Academics
  'academics.manage': { description: 'Manage academic structure', category: 'academics' },
  'academics.read': { description: 'View academic structure', category: 'academics' },

  // Attendance
  'attendance.student.record': { description: 'Record student attendance', category: 'attendance' },
  'attendance.student.read': { description: 'View student attendance', category: 'attendance' },
  'attendance.student.correct': {
    description: 'Correct student attendance',
    category: 'attendance',
  },
  'attendance.staff.read': { description: 'View staff attendance', category: 'attendance' },
  'attendance.staff.manage': { description: 'Manage staff attendance', category: 'attendance' },

  // Fees
  'fees.read': { description: 'View fee records', category: 'fees' },
  'fees.manage': { description: 'Manage fee structures and invoices', category: 'fees' },
  'payments.verify': { description: 'Verify payments', category: 'fees' },
  'discounts.manage': { description: 'Manage discounts and scholarships', category: 'fees' },
  'receipts.generate': { description: 'Generate receipts', category: 'fees' },

  // Payroll
  'payroll.read': { description: 'View payroll records', category: 'payroll' },
  'payroll.manage': { description: 'Manage payroll records', category: 'payroll' },
  'payroll.approve': { description: 'Approve payroll', category: 'payroll' },

  // Learning
  'learning.publish': { description: 'Publish learning resources', category: 'learning' },
  'learning.read': { description: 'Access learning resources', category: 'learning' },

  // Assessments
  'assessments.create': { description: 'Create assessments', category: 'assessments' },
  'assessments.grade': { description: 'Grade submissions', category: 'assessments' },
  'assessments.take': { description: 'Take assessments', category: 'assessments' },
  'results.release': { description: 'Release results', category: 'assessments' },
  'results.read': { description: 'View results', category: 'assessments' },

  // Documents
  'documents.create': { description: 'Create documents', category: 'documents' },
  'documents.read': { description: 'Read documents', category: 'documents' },
  'documents.manage': { description: 'Manage documents', category: 'documents' },

  // Live Sessions
  'live.create': { description: 'Create live sessions', category: 'live' },
  'live.join': { description: 'Join live sessions', category: 'live' },
  'live.manage': { description: 'Manage live sessions', category: 'live' },

  // Groups
  'groups.create': { description: 'Create study groups', category: 'groups' },
  'groups.read': { description: 'View study groups', category: 'groups' },
  'groups.manage': { description: 'Manage study groups', category: 'groups' },
  'groups.message': { description: 'Send messages in groups', category: 'groups' },
  'groups.moderate': { description: 'Moderate group content', category: 'groups' },

  // Events & Announcements
  'events.create': { description: 'Create events', category: 'events' },
  'announcements.publish': { description: 'Publish announcements', category: 'events' },
  'notifications.send': { description: 'Send notifications', category: 'events' },

  // Recruitment
  'recruitment.read': { description: 'View recruitment data', category: 'recruitment' },
  'recruitment.manage': { description: 'Manage recruitment', category: 'recruitment' },
  'recruitment.evaluate': { description: 'Evaluate candidates', category: 'recruitment' },

  // Reports
  'reports.academic': { description: 'View academic reports', category: 'reports' },
  'reports.financial': { description: 'View financial reports', category: 'reports' },
  'reports.attendance': { description: 'View attendance reports', category: 'reports' },
  'reports.staff': { description: 'View staff reports', category: 'reports' },

  // Audit & Settings
  'audit.read': { description: 'View audit logs', category: 'audit' },
  'settings.manage': { description: 'Manage system settings', category: 'settings' },
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;

export const ROLE_PERMISSIONS: Record<UserRole, PermissionKey[]> = {
  admin: Object.keys(PERMISSIONS) as PermissionKey[],
  accountant: [
    'school.manage',
    'users.read',
    'users.create',
    'users.update',
    'users.reset_password',
    'students.read',
    'students.create',
    'students.update',
    'staff.read',
    'academics.read',
    'attendance.student.read',
    'attendance.staff.read',
    'fees.read',
    'fees.manage',
    'payments.verify',
    'discounts.manage',
    'receipts.generate',
    'payroll.read',
    'payroll.manage',
    'reports.financial',
    'reports.attendance',
  ],
  teacher: [
    'students.read',
    'academics.read',
    'attendance.student.record',
    'attendance.student.read',
    'attendance.student.correct',
    'learning.publish',
    'learning.read',
    'assessments.create',
    'assessments.grade',
    'results.release',
    'results.read',
    'documents.create',
    'documents.read',
    'documents.manage',
    'live.create',
    'live.join',
    'live.manage',
    'groups.create',
    'groups.read',
    'groups.manage',
    'groups.message',
    'groups.moderate',
    'announcements.publish',
    'reports.academic',
  ],
  student: [
    'students.read',
    'academics.read',
    'attendance.student.read',
    'fees.read',
    'learning.read',
    'assessments.take',
    'results.read',
    'documents.read',
    'live.join',
    'groups.read',
    'groups.message',
  ],
};

export function hasPermission(role: UserRole, permission: PermissionKey): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getPermissionsForRole(role: UserRole): PermissionKey[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as PermissionKey[];
export const PERMISSION_CATEGORIES = [
  ...new Set(Object.values(PERMISSIONS).map((p) => p.category)),
];
