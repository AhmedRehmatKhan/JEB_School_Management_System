import { describe, expect, it } from 'vitest';
import {
  academicClassCreateSchema,
  announcementCreateSchema,
  announcementUpdateSchema,
  applicantCreateSchema,
  applicantUpdateSchema,
  assessmentCreateSchema,
  jobPostingCreateSchema,
  jobPostingUpdateSchema,
  sectionCreateSchema,
  subjectCreateSchema,
  assessmentResultsSaveSchema,
  assessmentUpdateSchema,
  attendanceMarkSchema,
  changePasswordSchema,
  createUserSchema,
  enrollmentCreateSchema,
  feeStructureCreateSchema,
  feeStructureUpdateSchema,
  groupMemberAddSchema,
  groupMessageCreateSchema,
  invoiceCreateSchema,
  invoiceUpdateSchema,
  learningResourceCreateSchema,
  learningResourceUpdateSchema,
  liveSessionCreateSchema,
  liveSessionUpdateSchema,
  loginSchema,
  paginationSchema,
  passwordSchema,
  paymentRecordSchema,
  payrollRunCreateSchema,
  payslipUpdateSchema,
  salaryProfileUpsertSchema,
  studentCreateSchema,
  studentUpdateSchema,
  studyGroupCreateSchema,
  studyGroupUpdateSchema,
  usernameSchema,
} from './index';

describe('usernameSchema', () => {
  it('lowercases valid usernames', () => {
    expect(usernameSchema.parse('Ahmad.Khan')).toBe('ahmad.khan');
  });

  it('rejects reserved usernames', () => {
    expect(usernameSchema.safeParse('admin').success).toBe(false);
    expect(usernameSchema.safeParse('dashboard').success).toBe(false);
  });

  it('rejects short or invalid usernames', () => {
    expect(usernameSchema.safeParse('ab').success).toBe(false);
    expect(usernameSchema.safeParse('has space').success).toBe(false);
    expect(usernameSchema.safeParse('UPPER!').success).toBe(false);
  });
});

describe('passwordSchema', () => {
  it('accepts a strong password', () => {
    expect(passwordSchema.safeParse('Str0ng!Passw0rd').success).toBe(true);
  });

  it('rejects weak passwords', () => {
    expect(passwordSchema.safeParse('short1!A').success).toBe(false);
    expect(passwordSchema.safeParse('alllowercase1!').success).toBe(false);
    expect(passwordSchema.safeParse('ALLUPPERCASE1!').success).toBe(false);
    expect(passwordSchema.safeParse('NoNumbers!!').success).toBe(false);
    expect(passwordSchema.safeParse('NoSymbols123').success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('validates a login payload', () => {
    const result = loginSchema.parse({ username: 'Ahmad.Khan', password: 'secret' });
    expect(result.username).toBe('ahmad.khan');
  });
});

describe('changePasswordSchema', () => {
  it('requires matching passwords', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'old-password',
      newPassword: 'Str0ng!Passw0rd',
      confirmPassword: 'different',
    });
    expect(result.success).toBe(false);
  });

  it('accepts matching strong passwords', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'old-password',
      newPassword: 'Str0ng!Passw0rd',
      confirmPassword: 'Str0ng!Passw0rd',
    });
    expect(result.success).toBe(true);
  });
});

describe('createUserSchema', () => {
  it('accepts a valid user', () => {
    const result = createUserSchema.safeParse({
      username: 'sara.ali.teach',
      fullName: 'Sara Ali',
      role: 'teacher',
    });
    expect(result.success).toBe(true);
  });

  it('rejects an unknown role', () => {
    const result = createUserSchema.safeParse({
      username: 'sara.ali',
      fullName: 'Sara Ali',
      role: 'principal',
    });
    expect(result.success).toBe(false);
  });
});

describe('paginationSchema', () => {
  it('coerces strings and applies defaults', () => {
    const result = paginationSchema.parse({ page: '3', limit: '50' });
    expect(result.page).toBe(3);
    expect(result.limit).toBe(50);
    expect(result.sortOrder).toBe('desc');
  });

  it('caps the limit at 100', () => {
    const result = paginationSchema.safeParse({ limit: '500' });
    expect(result.success).toBe(false);
  });
});

describe('studentCreateSchema', () => {
  it('accepts a minimal student', () => {
    const result = studentCreateSchema.safeParse({ fullName: 'Ali Raza' });
    expect(result.success).toBe(true);
  });

  it('accepts a student with enrollment and account', () => {
    const result = studentCreateSchema.safeParse({
      fullName: 'Ali Raza',
      gender: 'male',
      dob: '2015-04-12',
      guardianName: 'Raza Khan',
      guardianPhone: '+923001234567',
      enrollment: {
        academicYearId: '00000000-0000-0000-0000-000000000003',
        classId: '00000000-0000-0000-0000-000000000010',
        sectionId: '00000000-0000-0000-0000-000000000011',
        rollNumber: 7,
      },
      account: { username: 'ali.raza.study' },
    });
    expect(result.success).toBe(true);
  });

  it('rejects a bad date and a reserved username', () => {
    expect(studentCreateSchema.safeParse({ fullName: 'Ali', dob: '12-04-2015' }).success).toBe(
      false
    );
    expect(
      studentCreateSchema.safeParse({ fullName: 'Ali', account: { username: 'admin' } }).success
    ).toBe(false);
  });
});

describe('studentUpdateSchema', () => {
  it('requires a valid status', () => {
    expect(studentUpdateSchema.safeParse({ fullName: 'Ali', status: 'expelled' }).success).toBe(
      false
    );
    expect(studentUpdateSchema.safeParse({ fullName: 'Ali', status: 'active' }).success).toBe(true);
  });
});

describe('enrollmentCreateSchema', () => {
  it('coerces the roll number', () => {
    const result = enrollmentCreateSchema.parse({
      academicYearId: '00000000-0000-0000-0000-000000000003',
      classId: '00000000-0000-0000-0000-000000000010',
      sectionId: '00000000-0000-0000-0000-000000000011',
      rollNumber: '12',
    });
    expect(result.rollNumber).toBe(12);
  });

  it('rejects a non-positive roll number', () => {
    const result = enrollmentCreateSchema.safeParse({
      academicYearId: '00000000-0000-0000-0000-000000000003',
      classId: '00000000-0000-0000-0000-000000000010',
      sectionId: '00000000-0000-0000-0000-000000000011',
      rollNumber: 0,
    });
    expect(result.success).toBe(false);
  });
});

describe('attendanceMarkSchema', () => {
  it('accepts a section marking payload', () => {
    const result = attendanceMarkSchema.safeParse({
      sectionId: '00000000-0000-0000-0000-000000000011',
      date: '2026-10-19',
      entries: [
        { studentId: '00000000-0000-0000-0000-000000000012', status: 'present' },
        { studentId: '00000000-0000-0000-0000-000000000013', status: 'absent', remarks: 'Sick' },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects empty entries and unknown statuses', () => {
    const base = { sectionId: '00000000-0000-0000-0000-000000000011', date: '2026-10-19' };
    expect(attendanceMarkSchema.safeParse({ ...base, entries: [] }).success).toBe(false);
    expect(
      attendanceMarkSchema.safeParse({
        ...base,
        entries: [{ studentId: '00000000-0000-0000-0000-000000000012', status: 'sick' }],
      }).success
    ).toBe(false);
  });
});

describe('feeStructureCreateSchema', () => {
  it('accepts a valid fee structure', () => {
    const result = feeStructureCreateSchema.safeParse({
      academicYearId: '00000000-0000-0000-0000-000000000003',
      classId: '00000000-0000-0000-0000-000000000010',
      name: 'Monthly Tuition Fee',
      amountPaisa: '1500000',
    });
    expect(result.success).toBe(true);
    expect(result.data?.amountPaisa).toBe(1500000);
  });

  it('rejects a negative amount', () => {
    const result = feeStructureCreateSchema.safeParse({
      academicYearId: '00000000-0000-0000-0000-000000000003',
      classId: '00000000-0000-0000-0000-000000000010',
      name: 'Monthly Tuition Fee',
      amountPaisa: -5,
    });
    expect(result.success).toBe(false);
  });
});

describe('feeStructureUpdateSchema', () => {
  it('accepts amount zero (free item) and inactive flag', () => {
    const result = feeStructureUpdateSchema.safeParse({
      name: 'Library Fee',
      amountPaisa: 0,
      isActive: false,
    });
    expect(result.success).toBe(true);
  });
});

describe('invoiceCreateSchema', () => {
  const base = {
    studentId: '00000000-0000-0000-0000-000000000012',
    title: 'October Tuition Fee',
    amountPaisa: 1500000,
    dueDate: '2026-10-31',
  };

  it('accepts a valid invoice', () => {
    const result = invoiceCreateSchema.safeParse({ ...base, discountPaisa: 100000 });
    expect(result.success).toBe(true);
    expect(result.data?.discountPaisa).toBe(100000);
  });

  it('rejects a discount larger than the amount', () => {
    const result = invoiceCreateSchema.safeParse({ ...base, discountPaisa: 2000000 });
    expect(result.success).toBe(false);
  });

  it('rejects zero amounts and bad dates', () => {
    expect(invoiceCreateSchema.safeParse({ ...base, amountPaisa: 0 }).success).toBe(false);
    expect(invoiceCreateSchema.safeParse({ ...base, dueDate: '31-10-2026' }).success).toBe(false);
  });
});

describe('invoiceUpdateSchema', () => {
  it('only allows issued or cancelled status', () => {
    const base = {
      title: 'October Tuition Fee',
      amountPaisa: 1500000,
      dueDate: '2026-10-31',
    };
    expect(invoiceUpdateSchema.safeParse({ ...base, status: 'cancelled' }).success).toBe(true);
    expect(invoiceUpdateSchema.safeParse({ ...base, status: 'paid' }).success).toBe(false);
  });
});

describe('paymentRecordSchema', () => {
  it('accepts a valid payment', () => {
    const result = paymentRecordSchema.safeParse({
      amountPaisa: '500000',
      method: 'jazzcash',
      reference: 'TXN-12345',
      paidAt: '2026-10-19',
    });
    expect(result.success).toBe(true);
    expect(result.data?.amountPaisa).toBe(500000);
  });

  it('rejects unknown methods and zero amounts', () => {
    expect(paymentRecordSchema.safeParse({ amountPaisa: 100, method: 'bitcoin' }).success).toBe(
      false
    );
    expect(paymentRecordSchema.safeParse({ amountPaisa: 0, method: 'cash' }).success).toBe(false);
  });
});

describe('assessmentCreateSchema', () => {
  const base = {
    sectionId: '00000000-0000-0000-0000-000000000005',
    subjectId: '00000000-0000-0000-0000-000000000007',
    title: 'Chapter 3 Quiz',
    type: 'quiz',
    totalMarks: 20,
    assessmentDate: '2026-10-25',
  };

  it('accepts a valid assessment and defaults isPublished to false', () => {
    const result = assessmentCreateSchema.safeParse(base);
    expect(result.success).toBe(true);
    expect(result.data?.isPublished).toBe(false);
  });

  it('rejects unknown types and non-positive total marks', () => {
    expect(assessmentCreateSchema.safeParse({ ...base, type: 'presentation' }).success).toBe(false);
    expect(assessmentCreateSchema.safeParse({ ...base, totalMarks: 0 }).success).toBe(false);
  });

  it('rejects malformed dates', () => {
    expect(
      assessmentCreateSchema.safeParse({ ...base, assessmentDate: '25/10/2026' }).success
    ).toBe(false);
  });
});

describe('assessmentUpdateSchema', () => {
  it('requires the publish flag and validates marks', () => {
    const result = assessmentUpdateSchema.safeParse({
      title: 'Chapter 3 Quiz',
      totalMarks: '25',
      assessmentDate: '2026-10-25',
      isPublished: true,
    });
    expect(result.success).toBe(true);
    expect(result.data?.totalMarks).toBe(25);
    expect(
      assessmentUpdateSchema.safeParse({ title: 'x', totalMarks: 5, assessmentDate: '2026-10-25' })
        .success
    ).toBe(false);
  });
});

describe('assessmentResultsSaveSchema', () => {
  it('accepts numeric, string and null marks', () => {
    const result = assessmentResultsSaveSchema.safeParse({
      results: [
        { studentId: '00000000-0000-0000-0000-000000000012', marksObtained: 18.5 },
        { studentId: '00000000-0000-0000-0000-000000000013', marksObtained: '12' },
        { studentId: '00000000-0000-0000-0000-000000000014', marksObtained: null },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects negative marks and empty arrays', () => {
    expect(
      assessmentResultsSaveSchema.safeParse({
        results: [{ studentId: '00000000-0000-0000-0000-000000000012', marksObtained: -1 }],
      }).success
    ).toBe(false);
    expect(assessmentResultsSaveSchema.safeParse({ results: [] }).success).toBe(false);
  });
});

describe('learningResourceCreateSchema', () => {
  it('accepts an all-classes resource with empty class id', () => {
    const result = learningResourceCreateSchema.safeParse({
      classId: '',
      title: 'Welcome video',
      filePath: 'school/2026/welcome.mp4',
      fileName: 'welcome.mp4',
      fileSize: '1048576',
    });
    expect(result.success).toBe(true);
    expect(result.data?.fileSize).toBe(1048576);
  });

  it('rejects missing file info and oversized files', () => {
    expect(
      learningResourceCreateSchema.safeParse({
        title: 'x',
        filePath: '',
        fileName: '',
        fileSize: 0,
      }).success
    ).toBe(false);
    expect(
      learningResourceCreateSchema.safeParse({
        title: 'x',
        filePath: 'a/b.mp4',
        fileName: 'b.mp4',
        fileSize: 200_000_000,
      }).success
    ).toBe(false);
  });
});

describe('learningResourceUpdateSchema', () => {
  it('accepts a publish toggle', () => {
    const result = learningResourceUpdateSchema.safeParse({
      title: 'Welcome video',
      isPublished: true,
    });
    expect(result.success).toBe(true);
  });
});

describe('announcementCreateSchema', () => {
  it('accepts a school-wide announcement with an expiry date', () => {
    const result = announcementCreateSchema.safeParse({
      title: 'Sports day',
      body: 'Sports day is on Friday.',
      classId: '',
      sectionId: '',
      expiresAt: '2026-11-30',
      isPublished: true,
    });
    expect(result.success).toBe(true);
    expect(result.data?.isPublished).toBe(true);
  });

  it('defaults to draft and rejects empty titles', () => {
    const draft = announcementCreateSchema.safeParse({ title: 'Notice', body: 'Hello' });
    expect(draft.success).toBe(true);
    expect(draft.data?.isPublished).toBe(false);

    expect(announcementCreateSchema.safeParse({ title: '', body: 'Hello' }).success).toBe(false);
    expect(announcementCreateSchema.safeParse({ title: 'Notice', body: '' }).success).toBe(false);
  });
});

describe('announcementUpdateSchema', () => {
  it('requires a target publish state and accepts a section with class', () => {
    const result = announcementUpdateSchema.safeParse({
      title: 'Exam schedule',
      body: 'Midterms start Monday.',
      classId: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
      sectionId: '3f2504e0-4f89-11d3-9a0c-0305e82c3302',
      isPublished: false,
    });
    expect(result.success).toBe(true);
  });
});

describe('academicClassCreateSchema', () => {
  it('coerces the level and enforces 1-12', () => {
    const ok = academicClassCreateSchema.safeParse({ name: 'Class 6', level: '6' });
    expect(ok.success).toBe(true);
    expect(ok.data?.level).toBe(6);
    expect(academicClassCreateSchema.safeParse({ name: 'Class 13', level: 13 }).success).toBe(
      false
    );
    expect(academicClassCreateSchema.safeParse({ name: '', level: 5 }).success).toBe(false);
  });
});

describe('sectionCreateSchema', () => {
  it('accepts an optional class teacher and rejects a bad capacity', () => {
    const base = {
      classId: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
      name: 'A',
      capacity: '30',
    };
    const ok = sectionCreateSchema.safeParse({ ...base, classTeacherId: '' });
    expect(ok.success).toBe(true);
    expect(ok.data?.capacity).toBe(30);
    expect(sectionCreateSchema.safeParse({ ...base, classTeacherId: 'nope' }).success).toBe(false);
    expect(sectionCreateSchema.safeParse({ ...base, capacity: 0 }).success).toBe(false);
  });
});

describe('subjectCreateSchema', () => {
  it('requires a code and name and trims the description', () => {
    const ok = subjectCreateSchema.safeParse({
      code: ' MATH ',
      name: 'Mathematics',
      description: '  Core subject  ',
    });
    expect(ok.success).toBe(true);
    expect(ok.data?.code).toBe('MATH');
    expect(subjectCreateSchema.safeParse({ code: '', name: 'Mathematics' }).success).toBe(false);
  });
});

describe('salaryProfileUpsertSchema', () => {
  it('requires a positive basic salary and defaults allowances', () => {
    const base = {
      userId: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
      basicPaisa: 50_000_00,
    };
    const ok = salaryProfileUpsertSchema.safeParse(base);
    expect(ok.success).toBe(true);
    expect(ok.data?.allowancesPaisa).toBe(0);
    expect(salaryProfileUpsertSchema.safeParse({ ...base, basicPaisa: 0 }).success).toBe(false);
    expect(salaryProfileUpsertSchema.safeParse({ ...base, userId: 'nope' }).success).toBe(false);
  });
});

describe('payrollRunCreateSchema', () => {
  it('enforces a valid month and year', () => {
    expect(
      payrollRunCreateSchema.safeParse({ periodYear: '2026', periodMonth: '10' }).success
    ).toBe(true);
    expect(payrollRunCreateSchema.safeParse({ periodYear: 2026, periodMonth: 13 }).success).toBe(
      false
    );
    expect(payrollRunCreateSchema.safeParse({ periodYear: 1999, periodMonth: 1 }).success).toBe(
      false
    );
  });
});

describe('payslipUpdateSchema', () => {
  it('accepts zero deductions and rejects negative ones', () => {
    expect(payslipUpdateSchema.safeParse({ deductionsPaisa: 0 }).success).toBe(true);
    expect(payslipUpdateSchema.safeParse({ deductionsPaisa: -100 }).success).toBe(false);
  });
});

describe('jobPostingCreateSchema', () => {
  it('requires a title and description, and defaults type/positions', () => {
    const ok = jobPostingCreateSchema.safeParse({
      title: 'Senior Physics Teacher',
      description: 'Teach FSc physics.',
    });
    expect(ok.success).toBe(true);
    expect(ok.data?.employmentType).toBe('full_time');
    expect(ok.data?.positions).toBe(1);
    expect(jobPostingCreateSchema.safeParse({ title: '', description: 'x' }).success).toBe(false);
    expect(jobPostingCreateSchema.safeParse({ title: 'x', description: '' }).success).toBe(false);
    expect(
      jobPostingCreateSchema.safeParse({ title: 'x', description: 'y', positions: 0 }).success
    ).toBe(false);
    expect(
      jobPostingCreateSchema.safeParse({ title: 'x', description: 'y', closesOn: '20-01-2025' })
        .success
    ).toBe(false);
  });
});

describe('jobPostingUpdateSchema', () => {
  it('adds a status that defaults to open', () => {
    const ok = jobPostingUpdateSchema.safeParse({ title: 'x', description: 'y' });
    expect(ok.success).toBe(true);
    expect(ok.data?.status).toBe('open');
    expect(
      jobPostingUpdateSchema.safeParse({ title: 'x', description: 'y', status: 'archived' }).success
    ).toBe(false);
  });
});

describe('applicantCreateSchema', () => {
  it('requires a posting and valid contact details', () => {
    const base = {
      postingId: '3f2504e0-4f89-11d3-9a0c-0305e82c3301',
      fullName: 'Ayesha Khan',
      phone: '+923001234567',
    };
    expect(applicantCreateSchema.safeParse(base).success).toBe(true);
    expect(applicantCreateSchema.safeParse({ ...base, postingId: 'nope' }).success).toBe(false);
    expect(applicantCreateSchema.safeParse({ ...base, fullName: '' }).success).toBe(false);
    expect(applicantCreateSchema.safeParse({ ...base, phone: 'abc' }).success).toBe(false);
    expect(applicantCreateSchema.safeParse({ ...base, email: 'not-an-email' }).success).toBe(false);
  });
});

describe('applicantUpdateSchema', () => {
  it('validates stage and optional rating', () => {
    expect(applicantUpdateSchema.safeParse({ stage: 'shortlisted' }).success).toBe(true);
    expect(applicantUpdateSchema.safeParse({ stage: 'shortlisted', rating: '4' }).success).toBe(
      true
    );
    expect(applicantUpdateSchema.safeParse({ stage: 'shortlisted', rating: '' }).success).toBe(
      true
    );
    expect(applicantUpdateSchema.safeParse({ stage: 'maybe' }).success).toBe(false);
    expect(applicantUpdateSchema.safeParse({ stage: 'applied', rating: 6 }).success).toBe(false);
  });
});

describe('studyGroupCreateSchema', () => {
  it('requires a name and defaults members to an empty list', () => {
    const ok = studyGroupCreateSchema.safeParse({ name: 'Physics Clinic' });
    expect(ok.success).toBe(true);
    expect(ok.data?.memberIds).toEqual([]);
    expect(studyGroupCreateSchema.safeParse({ name: '' }).success).toBe(false);
    expect(studyGroupCreateSchema.safeParse({ name: 'x', subjectId: 'not-a-uuid' }).success).toBe(
      false
    );
    expect(studyGroupCreateSchema.safeParse({ name: 'x', memberIds: ['not-a-uuid'] }).success).toBe(
      false
    );
  });
});

describe('studyGroupUpdateSchema', () => {
  it('defaults isArchived to false and requires a name', () => {
    const ok = studyGroupUpdateSchema.safeParse({ name: 'Physics Clinic' });
    expect(ok.success).toBe(true);
    expect(ok.data?.isArchived).toBe(false);
    expect(studyGroupUpdateSchema.safeParse({ name: '' }).success).toBe(false);
  });
});

describe('groupMemberAddSchema', () => {
  it('requires at least one member uuid', () => {
    expect(
      groupMemberAddSchema.safeParse({ userIds: ['3f2504e0-4f89-11d3-9a0c-0305e82c3301'] }).success
    ).toBe(true);
    expect(groupMemberAddSchema.safeParse({ userIds: [] }).success).toBe(false);
    expect(groupMemberAddSchema.safeParse({ userIds: ['nope'] }).success).toBe(false);
  });
});

describe('groupMessageCreateSchema', () => {
  it('rejects empty and oversized messages', () => {
    expect(groupMessageCreateSchema.safeParse({ body: 'Salam everyone' }).success).toBe(true);
    expect(groupMessageCreateSchema.safeParse({ body: '   ' }).success).toBe(false);
    expect(groupMessageCreateSchema.safeParse({ body: 'x'.repeat(1001) }).success).toBe(false);
  });
});

describe('liveSessionCreateSchema', () => {
  it('requires an http link and a valid local date-time', () => {
    const base = {
      title: 'Algebra revision',
      joinUrl: 'https://meet.example.com/abc-defg-hij',
      scheduledStart: '2026-10-21T17:30',
    };
    const ok = liveSessionCreateSchema.safeParse(base);
    expect(ok.success).toBe(true);
    expect(ok.data?.status).toBe('scheduled');
    expect(liveSessionCreateSchema.safeParse({ ...base, title: '' }).success).toBe(false);
    expect(
      liveSessionCreateSchema.safeParse({ ...base, joinUrl: 'ftp://example.com/x' }).success
    ).toBe(false);
    expect(
      liveSessionCreateSchema.safeParse({ ...base, scheduledStart: '21-10-2026 17:30' }).success
    ).toBe(false);
  });
});

describe('liveSessionUpdateSchema', () => {
  it('accepts a valid status and rejects unknown ones', () => {
    const base = {
      title: 'Algebra revision',
      joinUrl: 'https://meet.example.com/abc-defg-hij',
      scheduledStart: '2026-10-21T17:30',
    };
    expect(liveSessionUpdateSchema.safeParse({ ...base, status: 'live' }).success).toBe(true);
    expect(liveSessionUpdateSchema.safeParse({ ...base, status: 'paused' }).success).toBe(false);
  });
});
