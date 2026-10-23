#!/usr/bin/env node
/**
 * RLS integration tests — verifies row-level security by impersonating users
 * (SET LOCAL ROLE authenticated + request.jwt.claims) against the live database.
 *
 * Requires in apps/web/.env.local (or ../.env.local):
 *   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY),
 *   SUPABASE_DB_URL  (Supabase dashboard → Connect → Session pooler / Direct URI)
 *
 * Run after: supabase db push --include-seed
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    process.env[match[1]] = match[2].replace(/^["']|["']$/g, '');
  }
}

for (const file of ['.env.local', '.env', '../.env.local', '../.env']) {
  loadEnvFile(resolve(process.cwd(), file));
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const dbUrl = process.env.SUPABASE_DB_URL;

const missing = [];
if (!url) missing.push('NEXT_PUBLIC_SUPABASE_URL');
if (!serviceKey) missing.push('SUPABASE_SECRET_KEY');
if (!dbUrl) missing.push('SUPABASE_DB_URL');
if (missing.length > 0) {
  console.error(`Missing required env: ${missing.join(', ')}`);
  console.error(
    'Add SUPABASE_DB_URL (Supabase dashboard → Connect → Session pooler URI) to apps/web/.env.local.'
  );
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const client = new pg.Client({
  connectionString: dbUrl,
  ssl:
    dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')
      ? undefined
      : { rejectUnauthorized: false },
});

const PASSWORD = 'RlsTest!2345';
const TEST_EMAILS = [
  'rls_test_admin',
  'rls_test_teacher',
  'rls_test_student_a',
  'rls_test_student_b',
  'rls_test_accountant',
];
const TEST_STUDENT_CODES = ['rls_test_a', 'rls_test_b'];

const results = [];
let schoolId = null;
const created = {
  userIds: [],
  studentIds: [],
  invoiceIds: [],
  payrollIds: [],
  recruitmentIds: [],
  groupIds: [],
  liveIds: [],
};

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
}

async function run(name, fn) {
  try {
    const detail = await fn();
    record(name, true, detail ?? '');
  } catch (error) {
    record(name, false, error.message);
  }
}

async function asUser(userId, fn) {
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL ROLE authenticated');
    await client.query(`SELECT set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify({ sub: userId, role: 'authenticated' }),
    ]);
    return await fn();
  } finally {
    await client.query('ROLLBACK');
  }
}

async function asAnon(fn) {
  await client.query('BEGIN');
  try {
    await client.query('SET LOCAL ROLE anon');
    return await fn();
  } finally {
    await client.query('ROLLBACK');
  }
}

async function countRows(sql, params = []) {
  const result = await client.query(sql, params);
  return Number(result.rows[0].count);
}

function expectError(error, expected) {
  if (!expected.test(error.message)) {
    throw new Error(`expected ${expected} but got: ${error.message}`);
  }
}

async function createAccount(username, role, fullName) {
  const { data, error } = await admin.auth.admin.createUser({
    email: `${username}@jeb.internal`,
    password: PASSWORD,
    email_confirm: true,
    app_metadata: { role },
  });
  if (error) throw new Error(`createUser(${username}): ${error.message}`);
  const id = data.user.id;
  created.userIds.push(id);

  const { error: profileError } = await admin.from('profiles').insert({
    id,
    school_id: schoolId,
    username,
    full_name: fullName,
    status: 'active',
    must_change_password: false,
  });
  if (profileError) throw new Error(`profile(${username}): ${profileError.message}`);

  const { error: roleError } = await admin.from('user_roles').insert({ user_id: id, role });
  if (roleError) throw new Error(`role(${username}): ${roleError.message}`);

  return id;
}

async function cleanup() {
  try {
    await admin.from('students').delete().in('student_code', TEST_STUDENT_CODES);
    await admin.from('announcements').delete().like('title', 'RLS %');
    await admin.from('assessments').delete().like('title', 'RLS Quiz%');
    await admin.from('learning_resources').delete().like('file_path', 'rls/%');
    await admin.from('payroll_runs').delete().like('note', 'RLS %');
    await admin.from('salary_profiles').delete().like('notes', 'RLS %');
    await admin.from('job_applicants').delete().like('full_name', 'RLS Candidate %');
    await admin.from('job_postings').delete().like('title', 'RLS %');
    await admin.from('study_groups').delete().like('name', 'RLS %');
    await admin.from('live_sessions').delete().like('title', 'RLS %');

    const { data } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    for (const user of data?.users ?? []) {
      const local = user.email?.split('@')[0];
      if (local && TEST_EMAILS.includes(local)) {
        await admin.auth.admin.deleteUser(user.id);
      }
    }

    const entityIds = [
      ...created.userIds,
      ...created.studentIds,
      ...created.invoiceIds,
      ...created.payrollIds,
      ...created.recruitmentIds,
      ...created.groupIds,
      ...created.liveIds,
    ];
    if (entityIds.length > 0) {
      await admin.from('audit_logs').delete().in('entity_id', entityIds);
    }
  } catch (error) {
    console.error(`Cleanup warning: ${error.message}`);
  }
}

async function main() {
  await client.connect();

  const { data: school, error: schoolError } = await admin
    .from('schools')
    .select('id')
    .eq('code', 'JEB')
    .single();
  if (schoolError || !school) {
    throw new Error('Seed data missing: school JEB not found. Run `npm run db:seed` first.');
  }
  schoolId = school.id;

  await cleanup();

  const { data: year } = await admin
    .from('academic_years')
    .select('id')
    .eq('school_id', schoolId)
    .eq('is_current', true)
    .single();
  const { data: class1 } = await admin
    .from('classes')
    .select('id')
    .eq('school_id', schoolId)
    .eq('level', 1)
    .single();
  const { data: class2 } = await admin
    .from('classes')
    .select('id')
    .eq('school_id', schoolId)
    .eq('level', 2)
    .single();
  const { data: section1 } = await admin
    .from('sections')
    .select('id')
    .eq('class_id', class1.id)
    .eq('academic_year_id', year.id)
    .eq('name', 'A')
    .single();
  const { data: section2 } = await admin
    .from('sections')
    .select('id')
    .eq('class_id', class2.id)
    .eq('academic_year_id', year.id)
    .eq('name', 'A')
    .single();
  const { data: subject } = await admin
    .from('subjects')
    .select('id')
    .eq('school_id', schoolId)
    .eq('code', 'MATH')
    .single();

  if (!year || !class1 || !class2 || !section1 || !section2 || !subject) {
    throw new Error(
      'Seed structure missing (year/classes/sections/subject). Run `npm run db:seed` first.'
    );
  }

  const adminId = await createAccount('rls_test_admin', 'admin', 'RLS Admin');
  const teacherId = await createAccount('rls_test_teacher', 'teacher', 'RLS Teacher');
  const studentAId = await createAccount('rls_test_student_a', 'student', 'RLS Student A');
  const studentBId = await createAccount('rls_test_student_b', 'student', 'RLS Student B');
  const accountantId = await createAccount('rls_test_accountant', 'accountant', 'RLS Accountant');

  const { data: studentA, error: studentAError } = await admin
    .from('students')
    .insert({
      school_id: schoolId,
      student_code: 'rls_test_a',
      admission_no: 'rls_test_a',
      full_name: 'RLS Student A',
      profile_id: studentAId,
    })
    .select('id')
    .single();
  if (studentAError) throw new Error(`student A: ${studentAError.message}`);
  const { data: studentB, error: studentBError } = await admin
    .from('students')
    .insert({
      school_id: schoolId,
      student_code: 'rls_test_b',
      admission_no: 'rls_test_b',
      full_name: 'RLS Student B',
      profile_id: studentBId,
    })
    .select('id')
    .single();
  if (studentBError) throw new Error(`student B: ${studentBError.message}`);
  created.studentIds.push(studentA.id, studentB.id);

  const { error: enrollError } = await admin.from('student_enrollments').insert([
    {
      student_id: studentA.id,
      academic_year_id: year.id,
      class_id: class1.id,
      section_id: section1.id,
      roll_number: 91,
    },
    {
      student_id: studentB.id,
      academic_year_id: year.id,
      class_id: class2.id,
      section_id: section2.id,
      roll_number: 92,
    },
  ]);
  if (enrollError) throw new Error(`enrollments: ${enrollError.message}`);

  const { error: assignmentError } = await admin.from('teacher_assignments').insert({
    teacher_id: teacherId,
    subject_id: subject.id,
    section_id: section1.id,
    academic_year_id: year.id,
  });
  if (assignmentError) throw new Error(`teacher assignment: ${assignmentError.message}`);

  const today = new Date().toISOString().slice(0, 10);
  const { error: attendanceError } = await admin.from('student_attendance').insert([
    { student_id: studentA.id, attendance_date: today, status: 'present', recorded_by: teacherId },
    { student_id: studentB.id, attendance_date: today, status: 'present', recorded_by: teacherId },
  ]);
  if (attendanceError) throw new Error(`attendance: ${attendanceError.message}`);

  const { data: invoiceA, error: invoiceAError } = await admin
    .from('student_invoices')
    .insert({
      school_id: schoolId,
      student_id: studentA.id,
      academic_year_id: year.id,
      invoice_no: 'RLS-INV-1',
      title: 'RLS Test Invoice A',
      amount_paisa: 100000,
      due_date: today,
      status: 'issued',
    })
    .select('id')
    .single();
  if (invoiceAError) throw new Error(`invoice A: ${invoiceAError.message}`);
  const { data: invoiceB, error: invoiceBError } = await admin
    .from('student_invoices')
    .insert({
      school_id: schoolId,
      student_id: studentB.id,
      academic_year_id: year.id,
      invoice_no: 'RLS-INV-2',
      title: 'RLS Test Invoice B',
      amount_paisa: 200000,
      due_date: today,
      status: 'issued',
    })
    .select('id')
    .single();
  if (invoiceBError) throw new Error(`invoice B: ${invoiceBError.message}`);
  created.invoiceIds.push(invoiceA.id, invoiceB.id);

  const { data: paymentA, error: paymentAError } = await admin
    .from('fee_payments')
    .insert({
      school_id: schoolId,
      invoice_id: invoiceA.id,
      student_id: studentA.id,
      receipt_no: 'RLS-RCPT-1',
      amount_paisa: 40000,
      method: 'cash',
      status: 'verified',
    })
    .select('id')
    .single();
  if (paymentAError) throw new Error(`payment A: ${paymentAError.message}`);
  created.invoiceIds.push(paymentA.id);

  const { data: assessmentRows, error: assessmentError } = await admin
    .from('assessments')
    .insert([
      {
        school_id: schoolId,
        academic_year_id: year.id,
        section_id: section1.id,
        subject_id: subject.id,
        teacher_id: teacherId,
        title: 'RLS Quiz Released',
        type: 'quiz',
        total_marks: 10,
        assessment_date: today,
        is_published: true,
        results_released_at: new Date().toISOString(),
        created_by: adminId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        section_id: section1.id,
        subject_id: subject.id,
        title: 'RLS Quiz Draft',
        type: 'quiz',
        total_marks: 10,
        assessment_date: today,
        is_published: false,
        created_by: adminId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        section_id: section1.id,
        subject_id: subject.id,
        title: 'RLS Quiz Unreleased',
        type: 'exam',
        total_marks: 10,
        assessment_date: today,
        is_published: true,
        created_by: adminId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        section_id: section2.id,
        subject_id: subject.id,
        title: 'RLS Quiz Other Section',
        type: 'quiz',
        total_marks: 10,
        assessment_date: today,
        is_published: true,
        results_released_at: new Date().toISOString(),
        created_by: adminId,
      },
    ])
    .select('id, title');
  if (assessmentError) throw new Error(`assessments: ${assessmentError.message}`);

  const assessmentByTitle = new Map((assessmentRows ?? []).map((row) => [row.title, row.id]));
  const releasedAssessmentId = assessmentByTitle.get('RLS Quiz Released');
  const draftAssessmentId = assessmentByTitle.get('RLS Quiz Draft');
  const unreleasedAssessmentId = assessmentByTitle.get('RLS Quiz Unreleased');
  const otherSectionAssessmentId = assessmentByTitle.get('RLS Quiz Other Section');

  const { error: resultsError } = await admin.from('assessment_results').insert([
    {
      school_id: schoolId,
      assessment_id: releasedAssessmentId,
      student_id: studentA.id,
      marks_obtained: 8,
    },
    {
      school_id: schoolId,
      assessment_id: unreleasedAssessmentId,
      student_id: studentA.id,
      marks_obtained: 5,
    },
    {
      school_id: schoolId,
      assessment_id: otherSectionAssessmentId,
      student_id: studentB.id,
      marks_obtained: 7,
    },
  ]);
  if (resultsError) throw new Error(`assessment results: ${resultsError.message}`);

  const { data: resourceRows, error: resourceError } = await admin
    .from('learning_resources')
    .insert([
      {
        school_id: schoolId,
        academic_year_id: year.id,
        class_id: class1.id,
        subject_id: subject.id,
        title: 'RLS Published Notes',
        file_path: 'rls/published.pdf',
        file_name: 'published.pdf',
        file_size: 1024,
        mime_type: 'application/pdf',
        is_published: true,
        uploaded_by: teacherId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        class_id: class1.id,
        title: 'RLS Draft Notes',
        file_path: 'rls/draft.pdf',
        file_name: 'draft.pdf',
        file_size: 2048,
        is_published: false,
        uploaded_by: teacherId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        class_id: class2.id,
        title: 'RLS Other Class Notes',
        file_path: 'rls/other.pdf',
        file_name: 'other.pdf',
        file_size: 512,
        is_published: true,
        uploaded_by: adminId,
      },
    ])
    .select('id, title');
  if (resourceError) throw new Error(`learning resources: ${resourceError.message}`);

  const resourceByTitle = new Map((resourceRows ?? []).map((row) => [row.title, row.id]));
  const draftResourceId = resourceByTitle.get('RLS Draft Notes');
  const otherClassResourceId = resourceByTitle.get('RLS Other Class Notes');

  const { data: announcementRows, error: announcementError } = await admin
    .from('announcements')
    .insert([
      {
        school_id: schoolId,
        academic_year_id: year.id,
        title: 'RLS School Notice',
        body: 'Whole-school notice.',
        is_published: true,
        published_at: new Date().toISOString(),
        created_by: adminId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        title: 'RLS School Draft',
        body: 'Admin draft.',
        is_published: false,
        created_by: adminId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        class_id: class1.id,
        title: 'RLS Class1 Notice',
        body: 'Class one notice.',
        is_published: true,
        published_at: new Date().toISOString(),
        created_by: adminId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        class_id: class2.id,
        title: 'RLS Class2 Notice',
        body: 'Class two notice.',
        is_published: true,
        published_at: new Date().toISOString(),
        created_by: adminId,
      },
      {
        school_id: schoolId,
        academic_year_id: year.id,
        class_id: class1.id,
        section_id: section1.id,
        title: 'RLS Section1 Notice',
        body: 'Section one notice.',
        is_published: true,
        published_at: new Date().toISOString(),
        created_by: adminId,
      },
    ])
    .select('id, title');
  if (announcementError) throw new Error(`announcements: ${announcementError.message}`);

  const announcementByTitle = new Map((announcementRows ?? []).map((row) => [row.title, row.id]));
  const draftAnnouncementId = announcementByTitle.get('RLS School Draft');
  const class2AnnouncementId = announcementByTitle.get('RLS Class2 Notice');
  const schoolAnnouncementId = announcementByTitle.get('RLS School Notice');

  const { data: salaryProfile, error: salaryProfileError } = await admin
    .from('salary_profiles')
    .insert({
      school_id: schoolId,
      user_id: teacherId,
      basic_paisa: 5000000,
      allowances_paisa: 500000,
      notes: 'RLS payroll fixture',
      created_by: adminId,
    })
    .select('id')
    .single();
  if (salaryProfileError) throw new Error(`salary profile: ${salaryProfileError.message}`);

  const { data: payrollRun, error: payrollRunError } = await admin
    .from('payroll_runs')
    .insert({
      school_id: schoolId,
      period_year: 2020,
      period_month: 1,
      note: 'RLS Payroll Run',
      created_by: adminId,
    })
    .select('id')
    .single();
  if (payrollRunError) throw new Error(`payroll run: ${payrollRunError.message}`);

  const { data: payslipRows, error: payslipFixtureError } = await admin
    .from('payslips')
    .insert([
      {
        run_id: payrollRun.id,
        user_id: teacherId,
        basic_paisa: 5000000,
        allowances_paisa: 500000,
        deductions_paisa: 100000,
      },
      {
        run_id: payrollRun.id,
        user_id: accountantId,
        basic_paisa: 4000000,
        allowances_paisa: 0,
        deductions_paisa: 0,
      },
    ])
    .select('id, user_id');
  if (payslipFixtureError) throw new Error(`payslips: ${payslipFixtureError.message}`);

  const teacherPayslipId = (payslipRows ?? []).find((row) => row.user_id === teacherId)?.id;
  created.payrollIds.push(
    salaryProfile.id,
    payrollRun.id,
    ...(payslipRows ?? []).map((row) => row.id)
  );

  const { data: jobPosting, error: jobPostingError } = await admin
    .from('job_postings')
    .insert({
      school_id: schoolId,
      title: 'RLS Hiring Post',
      department: 'Science',
      employment_type: 'full_time',
      description: 'RLS fixture posting.',
      positions: 2,
      posted_by: adminId,
    })
    .select('id')
    .single();
  if (jobPostingError) throw new Error(`job posting: ${jobPostingError.message}`);

  const { data: applicantRows, error: applicantFixtureError } = await admin
    .from('job_applicants')
    .insert([
      {
        school_id: schoolId,
        posting_id: jobPosting.id,
        full_name: 'RLS Candidate One',
        email: 'rls.one@example.com',
        stage: 'applied',
        created_by: adminId,
      },
      {
        school_id: schoolId,
        posting_id: jobPosting.id,
        full_name: 'RLS Candidate Two',
        stage: 'shortlisted',
        rating: 4,
        created_by: adminId,
      },
    ])
    .select('id');
  if (applicantFixtureError) throw new Error(`job applicants: ${applicantFixtureError.message}`);

  created.recruitmentIds.push(jobPosting.id, ...(applicantRows ?? []).map((row) => row.id));

  // ---- Study group + live class fixtures ----------------------------
  const { data: groupA, error: groupAError } = await admin
    .from('study_groups')
    .insert({
      school_id: schoolId,
      name: 'RLS Physics Circle',
      description: 'RLS fixture group.',
      created_by: teacherId,
    })
    .select('id')
    .single();
  if (groupAError) throw new Error(`study group A: ${groupAError.message}`);

  const { data: groupB, error: groupBError } = await admin
    .from('study_groups')
    .insert({
      school_id: schoolId,
      name: 'RLS Chemistry Circle',
      description: 'RLS fixture group for a different member.',
      created_by: adminId,
    })
    .select('id')
    .single();
  if (groupBError) throw new Error(`study group B: ${groupBError.message}`);

  const { error: groupMemberError } = await admin.from('study_group_members').insert([
    { group_id: groupA.id, school_id: schoolId, user_id: teacherId, added_by: teacherId },
    { group_id: groupA.id, school_id: schoolId, user_id: studentAId, added_by: teacherId },
    { group_id: groupB.id, school_id: schoolId, user_id: studentBId, added_by: adminId },
  ]);
  if (groupMemberError) throw new Error(`group members: ${groupMemberError.message}`);

  const { data: groupMessage, error: groupMessageError } = await admin
    .from('study_group_messages')
    .insert({
      group_id: groupA.id,
      school_id: schoolId,
      author_id: studentAId,
      body: 'RLS group message one',
    })
    .select('id')
    .single();
  if (groupMessageError) throw new Error(`group message: ${groupMessageError.message}`);

  const { data: liveSession, error: liveSessionError } = await admin
    .from('live_sessions')
    .insert({
      school_id: schoolId,
      title: 'RLS Live Revision',
      description: 'RLS fixture live session.',
      join_url: 'https://meet.example.com/rls-live',
      scheduled_start: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      status: 'scheduled',
      created_by: teacherId,
    })
    .select('id')
    .single();
  if (liveSessionError) throw new Error(`live session: ${liveSessionError.message}`);

  created.groupIds.push(groupA.id, groupB.id, groupMessage.id);
  created.liveIds.push(liveSession.id);

  // ---- Student scope ------------------------------------------------
  await run('student reads only their own student row', async () => {
    const count = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.students')
    );
    if (count !== 1) throw new Error(`expected 1, got ${count}`);
  });

  await run('student cannot read another student', async () => {
    const count = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.students WHERE id = $1', [studentB.id])
    );
    if (count !== 0) throw new Error(`expected 0, got ${count}`);
  });

  await run('student reads only their own profile', async () => {
    const count = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.profiles')
    );
    if (count !== 1) throw new Error(`expected 1, got ${count}`);
  });

  await run('student reads only their own enrollment', async () => {
    const count = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.student_enrollments')
    );
    if (count !== 1) throw new Error(`expected 1, got ${count}`);
  });

  await run('student reads only their own attendance', async () => {
    const count = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.student_attendance')
    );
    if (count !== 1) throw new Error(`expected 1, got ${count}`);
  });

  await run('student reads only their own invoices', async () => {
    const own = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.invoice_balances')
    );
    const other = await asUser(studentAId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.invoice_balances WHERE student_id = $1',
        [studentB.id]
      )
    );
    if (own !== 1 || other !== 0) {
      throw new Error(`own=${own} (expected 1), other=${other} (expected 0)`);
    }
  });

  await run('student reads only their own fee payments', async () => {
    const count = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.fee_payments')
    );
    if (count !== 1) throw new Error(`expected 1, got ${count}`);
  });

  await run('student cannot insert invoices', async () => {
    let blocked = false;
    await asUser(studentAId, async () => {
      try {
        await client.query(
          `INSERT INTO public.student_invoices (school_id, student_id, academic_year_id, invoice_no, title, amount_paisa, due_date) VALUES ($1, $2, $3, 'RLS-INV-X', 'Nope', 1000, CURRENT_DATE)`,
          [schoolId, studentA.id, year.id]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('insert was not blocked by RLS');
  });

  await run('student cannot insert students', async () => {
    let blocked = false;
    await asUser(studentAId, async () => {
      try {
        await client.query(
          `INSERT INTO public.students (school_id, student_code, admission_no, full_name) VALUES ($1, 'rls_forbidden', 'rls_forbidden', 'Nope')`,
          [schoolId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('insert was not blocked by RLS');
  });

  await run('student cannot update their own profile directly', async () => {
    const result = await asUser(studentAId, () =>
      client.query(`UPDATE public.profiles SET full_name = 'Escalated' WHERE id = $1`, [studentAId])
    );
    if (result.rowCount !== 0) throw new Error(`expected 0 rows updated, got ${result.rowCount}`);
  });

  await run('student reads only published assessments for own section', async () => {
    const visible = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.assessments')
    );
    const draft = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.assessments WHERE id = $1', [
        draftAssessmentId,
      ])
    );
    const otherSection = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.assessments WHERE id = $1', [
        otherSectionAssessmentId,
      ])
    );
    if (visible !== 2) throw new Error(`visible=${visible} (expected 2)`);
    if (draft !== 0) throw new Error('draft assessment should be hidden');
    if (otherSection !== 0) throw new Error('other section assessment should be hidden');
  });

  await run('student reads only their own released results', async () => {
    const total = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.assessment_results')
    );
    const unreleased = await asUser(studentAId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.assessment_results WHERE assessment_id = $1',
        [unreleasedAssessmentId]
      )
    );
    const otherStudent = await asUser(studentAId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.assessment_results WHERE student_id = $1',
        [studentB.id]
      )
    );
    if (total !== 1) throw new Error(`total=${total} (expected 1)`);
    if (unreleased !== 0) throw new Error('unreleased results should be hidden');
    if (otherStudent !== 0) throw new Error('other student result should be hidden');
  });

  await run('student cannot insert assessment results', async () => {
    let blocked = false;
    await asUser(studentAId, async () => {
      try {
        await client.query(
          `INSERT INTO public.assessment_results (school_id, assessment_id, student_id, marks_obtained) VALUES ($1, $2, $3, 10)`,
          [schoolId, draftAssessmentId, studentA.id]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('insert was not blocked by RLS');
  });

  await run('student reads only published resources for own class', async () => {
    const total = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.learning_resources')
    );
    const draft = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.learning_resources WHERE id = $1', [
        draftResourceId,
      ])
    );
    const otherClass = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.learning_resources WHERE id = $1', [
        otherClassResourceId,
      ])
    );
    if (total !== 1) throw new Error(`total=${total} (expected 1)`);
    if (draft !== 0) throw new Error('draft resource should be hidden');
    if (otherClass !== 0) throw new Error('other class resource should be hidden');
  });

  await run('student reads school-wide and own-class announcements only', async () => {
    const visible = await asUser(studentAId, () =>
      countRows("SELECT count(*)::int AS count FROM public.announcements WHERE title LIKE 'RLS %'")
    );
    const draft = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.announcements WHERE id = $1', [
        draftAnnouncementId,
      ])
    );
    const otherClass = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.announcements WHERE id = $1', [
        class2AnnouncementId,
      ])
    );
    if (visible !== 3) throw new Error(`visible=${visible} (expected 3)`);
    if (draft !== 0) throw new Error('draft announcement should be hidden');
    if (otherClass !== 0) throw new Error('other class announcement should be hidden');
  });

  await run('student sees no payroll rows', async () => {
    const payslips = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.payslips')
    );
    const runs = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.payroll_runs')
    );
    const profiles = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.salary_profiles')
    );
    if (payslips !== 0 || runs !== 0 || profiles !== 0) {
      throw new Error(`payslips=${payslips}, runs=${runs}, profiles=${profiles} (expected 0/0/0)`);
    }
  });

  await run('student reads only groups they belong to', async () => {
    const own = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.study_groups WHERE id = $1', [groupA.id])
    );
    const other = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.study_groups WHERE id = $1', [groupB.id])
    );
    const ownMessages = await asUser(studentAId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.study_group_messages WHERE group_id = $1',
        [groupA.id]
      )
    );
    const otherMessages = await asUser(studentAId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.study_group_messages WHERE group_id = $1',
        [groupB.id]
      )
    );
    if (own !== 1 || other !== 0 || ownMessages !== 1 || otherMessages !== 0) {
      throw new Error(
        `own=${own}, other=${other}, ownMessages=${ownMessages}, otherMessages=${otherMessages} (expected 1/0/1/0)`
      );
    }
  });

  await run('student posts only in their own group', async () => {
    await asUser(studentAId, () =>
      client.query(
        `INSERT INTO public.study_group_messages (group_id, school_id, author_id, body) VALUES ($1, $2, $3, 'RLS student message')`,
        [groupA.id, schoolId, studentAId]
      )
    );

    let blocked = false;
    await asUser(studentAId, async () => {
      try {
        await client.query(
          `INSERT INTO public.study_group_messages (group_id, school_id, author_id, body) VALUES ($1, $2, $3, 'RLS forbidden message')`,
          [groupB.id, schoolId, studentAId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('posting to a foreign group was not blocked');
  });

  await run('student cannot create groups or manage members', async () => {
    let groupBlocked = false;
    await asUser(studentAId, async () => {
      try {
        await client.query(
          `INSERT INTO public.study_groups (school_id, name) VALUES ($1, 'RLS Student Group')`,
          [schoolId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        groupBlocked = true;
      }
    });

    let memberBlocked = false;
    await asUser(studentAId, async () => {
      try {
        await client.query(
          `INSERT INTO public.study_group_members (group_id, school_id, user_id) VALUES ($1, $2, $3)`,
          [groupA.id, schoolId, studentBId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        memberBlocked = true;
      }
    });
    if (!groupBlocked || !memberBlocked) {
      throw new Error(`groupBlocked=${groupBlocked}, memberBlocked=${memberBlocked}`);
    }
  });

  await run('student reads live sessions but cannot create or update them', async () => {
    const visible = await asUser(studentAId, () =>
      countRows('SELECT count(*)::int AS count FROM public.live_sessions WHERE id = $1', [
        liveSession.id,
      ])
    );
    if (visible !== 1) throw new Error(`expected 1 live session, got ${visible}`);

    let createBlocked = false;
    await asUser(studentAId, async () => {
      try {
        await client.query(
          `INSERT INTO public.live_sessions (school_id, title, join_url, scheduled_start) VALUES ($1, 'RLS Student Live', 'https://meet.example.com/nope', now())`,
          [schoolId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        createBlocked = true;
      }
    });

    const update = await asUser(studentAId, () =>
      client.query("UPDATE public.live_sessions SET status = 'live' WHERE id = $1", [
        liveSession.id,
      ])
    );
    if (!createBlocked || update.rowCount !== 0) {
      throw new Error(
        `createBlocked=${createBlocked}, updates=${update.rowCount} (expected true/0)`
      );
    }
  });

  await run('announcement reads are personal', async () => {
    await asUser(studentAId, async () => {
      await client.query(
        `INSERT INTO public.announcement_reads (announcement_id, user_id) VALUES ($1, $2)`,
        [schoolAnnouncementId, studentAId]
      );
      const result = await client.query(
        `SELECT count(*)::int AS count FROM public.announcement_reads`
      );
      if (result.rows[0]?.count !== 1) {
        throw new Error(`expected 1 read row, got ${result.rows[0]?.count}`);
      }
    });

    let blocked = false;
    await asUser(studentBId, async () => {
      try {
        await client.query(
          `INSERT INTO public.announcement_reads (announcement_id, user_id) VALUES ($1, $2)`,
          [schoolAnnouncementId, studentAId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('reading for another user was not blocked');
  });

  // ---- Teacher scope ------------------------------------------------
  await run('teacher reads assigned student but not unassigned student', async () => {
    const assigned = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.students WHERE id = $1', [studentA.id])
    );
    const unassigned = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.students WHERE id = $1', [studentB.id])
    );
    if (assigned !== 1 || unassigned !== 0) {
      throw new Error(`assigned=${assigned} (expected 1), unassigned=${unassigned} (expected 0)`);
    }
  });

  await run('teacher reads profiles of self and assigned students only', async () => {
    const own = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.profiles WHERE id = $1', [teacherId])
    );
    const assigned = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.profiles WHERE id = $1', [studentAId])
    );
    const otherStaff = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.profiles WHERE id = $1', [accountantId])
    );
    if (own !== 1) throw new Error('own profile not visible');
    if (assigned !== 1) throw new Error('assigned student profile not visible');
    if (otherStaff !== 0) throw new Error('other staff profile should be hidden');
  });

  await run('teacher reads attendance only in assigned sections', async () => {
    const count = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.student_attendance')
    );
    if (count !== 1) throw new Error(`expected 1, got ${count}`);
  });

  await run('teacher cannot read fee records', async () => {
    const invoices = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.student_invoices')
    );
    const payments = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.fee_payments')
    );
    if (invoices !== 0 || payments !== 0) {
      throw new Error(`invoices=${invoices}, payments=${payments} (expected 0/0)`);
    }
  });

  await run('teacher records attendance for assigned student', async () => {
    await asUser(teacherId, () =>
      client.query(
        `INSERT INTO public.student_attendance (student_id, attendance_date, status, recorded_by) VALUES ($1, '2000-01-01', 'present', $2)`,
        [studentA.id, teacherId]
      )
    );
  });

  await run('teacher cannot record attendance for unassigned student', async () => {
    let blocked = false;
    await asUser(teacherId, async () => {
      try {
        await client.query(
          `INSERT INTO public.student_attendance (student_id, attendance_date, status, recorded_by) VALUES ($1, '2000-01-01', 'present', $2)`,
          [studentB.id, teacherId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('insert was not blocked by RLS');
  });

  await run('per-user revoke blocks teacher attendance writes (revoke wins)', async () => {
    await admin.from('user_permission_overrides').insert({
      user_id: teacherId,
      permission_code: 'attendance.student.record',
      effect: 'revoke',
    });
    let blocked = false;
    await asUser(teacherId, async () => {
      try {
        await client.query(
          `INSERT INTO public.student_attendance (student_id, attendance_date, status, recorded_by) VALUES ($1, '2000-01-02', 'present', $2)`,
          [studentA.id, teacherId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    await admin.from('user_permission_overrides').delete().eq('user_id', teacherId);
    if (!blocked) throw new Error('revoked permission did not block the write');
  });

  await run('teacher reads results only for assessments they teach', async () => {
    const taught = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.assessment_results')
    );
    const otherSection = await asUser(teacherId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.assessment_results WHERE assessment_id = $1',
        [otherSectionAssessmentId]
      )
    );
    if (taught !== 2) throw new Error(`taught=${taught} (expected 2)`);
    if (otherSection !== 0) throw new Error('other section results should be hidden');
  });

  await run('teacher creates assessments for taught sections, not others', async () => {
    await asUser(teacherId, () =>
      client.query(
        `INSERT INTO public.assessments (school_id, academic_year_id, section_id, subject_id, title, type, total_marks, assessment_date, is_published) VALUES ($1, $2, $3, $4, 'RLS Teacher Quiz', 'quiz', 10, CURRENT_DATE, false)`,
        [schoolId, year.id, section1.id, subject.id]
      )
    );
    let blocked = false;
    await asUser(teacherId, async () => {
      try {
        await client.query(
          `INSERT INTO public.assessments (school_id, academic_year_id, section_id, subject_id, title, type, total_marks, assessment_date, is_published) VALUES ($1, $2, $3, $4, 'RLS Teacher Quiz Far', 'quiz', 10, CURRENT_DATE, false)`,
          [schoolId, year.id, section2.id, subject.id]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('insert into unassigned section was not blocked');
  });

  await run('teacher uploads resources for taught classes only', async () => {
    await asUser(teacherId, () =>
      client.query(
        `INSERT INTO public.learning_resources (school_id, academic_year_id, class_id, title, file_path, file_name, file_size, is_published) VALUES ($1, $2, $3, 'RLS Teacher Notes', 'rls/teacher.pdf', 'teacher.pdf', 100, false)`,
        [schoolId, year.id, class1.id]
      )
    );
    let blocked = false;
    await asUser(teacherId, async () => {
      try {
        await client.query(
          `INSERT INTO public.learning_resources (school_id, academic_year_id, class_id, title, file_path, file_name, file_size, is_published) VALUES ($1, $2, $3, 'RLS Teacher Notes Far', 'rls/teacher-far.pdf', 'teacher-far.pdf', 100, false)`,
          [schoolId, year.id, class2.id]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('resource insert into unassigned class was not blocked');
  });

  await run('teacher reads school-wide and taught-class announcements', async () => {
    const visible = await asUser(teacherId, () =>
      countRows("SELECT count(*)::int AS count FROM public.announcements WHERE title LIKE 'RLS %'")
    );
    const adminDraft = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.announcements WHERE id = $1', [
        draftAnnouncementId,
      ])
    );
    const otherClass = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.announcements WHERE id = $1', [
        class2AnnouncementId,
      ])
    );
    if (visible !== 3) throw new Error(`visible=${visible} (expected 3)`);
    if (adminDraft !== 0) throw new Error('admin draft should be hidden from teacher');
    if (otherClass !== 0) throw new Error('other class announcement should be hidden');
  });

  await run('teacher creates announcements for school/taught classes only', async () => {
    await asUser(teacherId, () =>
      client.query(
        `INSERT INTO public.announcements (school_id, academic_year_id, title, body, is_published, created_by) VALUES ($1, $2, 'RLS Teacher Notice', 'Body', true, $3)`,
        [schoolId, year.id, teacherId]
      )
    );
    let blocked = false;
    await asUser(teacherId, async () => {
      try {
        await client.query(
          `INSERT INTO public.announcements (school_id, academic_year_id, class_id, title, body, is_published, created_by) VALUES ($1, $2, $3, 'RLS Teacher Far Notice', 'Body', true, $4)`,
          [schoolId, year.id, class2.id, teacherId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('announcement for unassigned class was not blocked');
  });

  await run('teacher cannot modify announcements created by others', async () => {
    const result = await asUser(teacherId, () =>
      client.query(`DELETE FROM public.announcements WHERE id = $1`, [schoolAnnouncementId])
    );
    if (result.rowCount !== 0) {
      throw new Error(`expected 0 rows deleted, got ${result.rowCount}`);
    }
  });

  await run('teacher reads only their own payslip and run', async () => {
    const payslips = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.payslips WHERE run_id = $1', [
        payrollRun.id,
      ])
    );
    const runs = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.payroll_runs WHERE id = $1', [
        payrollRun.id,
      ])
    );
    if (payslips !== 1 || runs !== 1) {
      throw new Error(`payslips=${payslips} (expected 1), runs=${runs} (expected 1)`);
    }
  });

  await run('teacher cannot read salary profiles', async () => {
    const count = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.salary_profiles WHERE user_id = $1', [
        teacherId,
      ])
    );
    if (count !== 0) throw new Error(`expected 0, got ${count}`);
  });

  await run('teacher cannot edit payslips or payroll runs', async () => {
    const payslipUpdate = await asUser(teacherId, () =>
      client.query('UPDATE public.payslips SET deductions_paisa = 0 WHERE id = $1', [
        teacherPayslipId,
      ])
    );
    const runUpdate = await asUser(teacherId, () =>
      client.query("UPDATE public.payroll_runs SET status = 'paid' WHERE id = $1", [payrollRun.id])
    );
    if (payslipUpdate.rowCount !== 0 || runUpdate.rowCount !== 0) {
      throw new Error(
        `payslip rows=${payslipUpdate.rowCount}, run rows=${runUpdate.rowCount} (expected 0/0)`
      );
    }
  });

  await run('teacher cannot read audit logs', async () => {
    const count = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.audit_logs')
    );
    if (count !== 0) throw new Error(`expected 0, got ${count}`);
  });

  await run('teacher cannot read or update recruitment data', async () => {
    const postings = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.job_postings')
    );
    const applicants = await asUser(teacherId, () =>
      countRows('SELECT count(*)::int AS count FROM public.job_applicants')
    );
    const update = await asUser(teacherId, () =>
      client.query("UPDATE public.job_applicants SET stage = 'hired' WHERE id = $1", [
        applicantRows[0].id,
      ])
    );
    if (postings !== 0 || applicants !== 0 || update.rowCount !== 0) {
      throw new Error(
        `postings=${postings}, applicants=${applicants}, updates=${update.rowCount} (expected 0/0/0)`
      );
    }
  });

  await run('teacher reads all groups and can post as a member', async () => {
    const groups = await asUser(teacherId, () =>
      countRows("SELECT count(*)::int AS count FROM public.study_groups WHERE name LIKE 'RLS %'")
    );
    const messages = await asUser(teacherId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.study_group_messages WHERE group_id = $1',
        [groupA.id]
      )
    );
    if (groups !== 2 || messages !== 1) {
      throw new Error(`groups=${groups} (expected 2), messages=${messages} (expected 1)`);
    }

    await asUser(teacherId, async () => {
      await client.query(
        `INSERT INTO public.study_group_members (group_id, school_id, user_id, added_by) VALUES ($1, $2, $3, $4)`,
        [groupA.id, schoolId, studentBId, teacherId]
      );
      await client.query(
        `INSERT INTO public.study_group_messages (group_id, school_id, author_id, body) VALUES ($1, $2, $3, 'RLS teacher message')`,
        [groupA.id, schoolId, teacherId]
      );
    });
  });

  await run('teacher creates and updates live sessions', async () => {
    await asUser(teacherId, async () => {
      const inserted = await client.query(
        `INSERT INTO public.live_sessions (school_id, title, join_url, scheduled_start, created_by) VALUES ($1, 'RLS Teacher Live', 'https://meet.example.com/rls-teacher', now() + interval '2 days', $2) RETURNING id`,
        [schoolId, teacherId]
      );
      const sessionId = inserted.rows[0]?.id;
      const update = await client.query(
        "UPDATE public.live_sessions SET status = 'live' WHERE id = $1",
        [sessionId]
      );
      if (update.rowCount !== 1) {
        throw new Error(`expected 1 row updated, got ${update.rowCount}`);
      }
    });
  });

  // ---- Accountant scope ---------------------------------------------
  await run('accountant reads all students', async () => {
    const count = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.students WHERE id IN ($1, $2)', [
        studentA.id,
        studentB.id,
      ])
    );
    if (count !== 2) throw new Error(`expected 2 test students, got ${count}`);
  });

  await run('accountant reads all attendance', async () => {
    const count = await asUser(accountantId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.student_attendance WHERE student_id IN ($1, $2)',
        [studentA.id, studentB.id]
      )
    );
    if (count !== 2) throw new Error(`expected 2, got ${count}`);
  });

  await run('accountant reads all invoices', async () => {
    const count = await asUser(accountantId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.student_invoices WHERE student_id IN ($1, $2)',
        [studentA.id, studentB.id]
      )
    );
    if (count !== 2) throw new Error(`expected 2, got ${count}`);
  });

  await run('accountant reads all fee payments', async () => {
    const count = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.fee_payments WHERE student_id = $1', [
        studentA.id,
      ])
    );
    if (count !== 1) throw new Error(`expected 1, got ${count}`);
  });

  await run('accountant records payment and invoice flips to paid', async () => {
    await asUser(accountantId, async () => {
      await client.query(
        `INSERT INTO public.fee_payments (school_id, invoice_id, student_id, receipt_no, amount_paisa, method) VALUES ($1, $2, $3, 'RLS-RCPT-2', 60000, 'cash')`,
        [schoolId, invoiceA.id, studentA.id]
      );
      const result = await client.query(
        `SELECT status FROM public.student_invoices WHERE id = $1`,
        [invoiceA.id]
      );
      if (result.rows[0]?.status !== 'paid') {
        throw new Error(`expected status paid, got ${result.rows[0]?.status}`);
      }
    });
  });

  await run('per-user revoke blocks accountant fee writes (revoke wins)', async () => {
    await admin.from('user_permission_overrides').insert([
      { user_id: accountantId, permission_code: 'fees.manage', effect: 'revoke' },
      { user_id: accountantId, permission_code: 'payments.verify', effect: 'revoke' },
    ]);
    let blocked = false;
    await asUser(accountantId, async () => {
      try {
        await client.query(
          `INSERT INTO public.fee_payments (school_id, invoice_id, student_id, receipt_no, amount_paisa, method) VALUES ($1, $2, $3, 'RLS-RCPT-3', 5000, 'cash')`,
          [schoolId, invoiceB.id, studentB.id]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    await admin.from('user_permission_overrides').delete().eq('user_id', accountantId);
    if (!blocked) throw new Error('revoked permissions did not block the write');
  });

  await run('accountant cannot read audit logs', async () => {
    const count = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.audit_logs')
    );
    if (count !== 0) throw new Error(`expected 0, got ${count}`);
  });

  await run('accountant cannot insert academic classes', async () => {
    let blocked = false;
    await asUser(accountantId, async () => {
      try {
        await client.query(
          `INSERT INTO public.classes (school_id, name, level) VALUES ($1, 'RLS Forbidden', 99)`,
          [schoolId]
        );
      } catch (error) {
        expectError(error, /row-level security|violates check constraint/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('insert was not blocked');
  });

  await run('accountant cannot read learning or assessments', async () => {
    const assessments = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.assessments')
    );
    const resources = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.learning_resources')
    );
    if (assessments !== 0 || resources !== 0) {
      throw new Error(`assessments=${assessments}, resources=${resources} (expected 0/0)`);
    }
  });

  await run('accountant cannot read recruitment data', async () => {
    const postings = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.job_postings')
    );
    const applicants = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.job_applicants')
    );
    if (postings !== 0 || applicants !== 0) {
      throw new Error(`postings=${postings}, applicants=${applicants} (expected 0/0)`);
    }
  });

  await run('accountant cannot read groups or live sessions', async () => {
    const groups = await asUser(accountantId, () =>
      countRows("SELECT count(*)::int AS count FROM public.study_groups WHERE name LIKE 'RLS %'")
    );
    const messages = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.study_group_messages')
    );
    const live = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.live_sessions')
    );
    if (groups !== 0 || messages !== 0 || live !== 0) {
      throw new Error(`groups=${groups}, messages=${messages}, live=${live} (expected 0/0/0)`);
    }
  });

  await run('accountant reads only school-wide published announcements', async () => {
    const count = await asUser(accountantId, () =>
      countRows("SELECT count(*)::int AS count FROM public.announcements WHERE title LIKE 'RLS %'")
    );
    if (count !== 1) throw new Error(`expected 1, got ${count}`);
  });

  await run('accountant reads salary profiles, payslips, and runs', async () => {
    const profiles = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.salary_profiles WHERE user_id = $1', [
        teacherId,
      ])
    );
    const payslips = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.payslips WHERE run_id = $1', [
        payrollRun.id,
      ])
    );
    const runs = await asUser(accountantId, () =>
      countRows('SELECT count(*)::int AS count FROM public.payroll_runs WHERE id = $1', [
        payrollRun.id,
      ])
    );
    if (profiles !== 1 || payslips !== 2 || runs !== 1) {
      throw new Error(`profiles=${profiles}, payslips=${payslips}, runs=${runs} (expected 1/2/1)`);
    }
  });

  await run('accountant edits draft payslips and can create runs', async () => {
    const update = await asUser(accountantId, () =>
      client.query('UPDATE public.payslips SET deductions_paisa = 200000 WHERE id = $1', [
        teacherPayslipId,
      ])
    );
    if (update.rowCount !== 1) throw new Error(`expected 1 row updated, got ${update.rowCount}`);

    await asUser(accountantId, () =>
      client.query(
        `INSERT INTO public.payroll_runs (school_id, period_year, period_month) VALUES ($1, 2020, 2)`,
        [schoolId]
      )
    );
  });

  await run('teacher cannot insert salary profiles', async () => {
    let blocked = false;
    await asUser(teacherId, async () => {
      try {
        await client.query(
          `INSERT INTO public.salary_profiles (school_id, user_id, basic_paisa) VALUES ($1, $2, 1000000)`,
          [schoolId, studentAId]
        );
      } catch (error) {
        expectError(error, /row-level security/i);
        blocked = true;
      }
    });
    if (!blocked) throw new Error('salary profile insert was not blocked');
  });

  // ---- Admin scope ---------------------------------------------------
  await run('admin reads all students', async () => {
    const count = await asUser(adminId, () =>
      countRows('SELECT count(*)::int AS count FROM public.students WHERE id IN ($1, $2)', [
        studentA.id,
        studentB.id,
      ])
    );
    if (count !== 2) throw new Error(`expected 2 test students, got ${count}`);
  });

  await run('admin reads all invoices', async () => {
    const count = await asUser(adminId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.student_invoices WHERE student_id IN ($1, $2)',
        [studentA.id, studentB.id]
      )
    );
    if (count !== 2) throw new Error(`expected 2, got ${count}`);
  });

  await run('admin reads all assessments and resources', async () => {
    const assessments = await asUser(adminId, () =>
      countRows(
        "SELECT count(*)::int AS count FROM public.assessments WHERE title LIKE 'RLS Quiz%'"
      )
    );
    const resources = await asUser(adminId, () =>
      countRows(
        "SELECT count(*)::int AS count FROM public.learning_resources WHERE file_path LIKE 'rls/%'"
      )
    );
    if (assessments !== 4 || resources !== 3) {
      throw new Error(
        `assessments=${assessments} (expected 4), resources=${resources} (expected 3)`
      );
    }
  });

  await run('admin can read audit logs', async () => {
    await asUser(adminId, () => countRows('SELECT count(*)::int AS count FROM public.audit_logs'));
  });

  await run('approved payroll runs lock payslips', async () => {
    const payslips = await asUser(adminId, () =>
      countRows('SELECT count(*)::int AS count FROM public.payslips WHERE run_id = $1', [
        payrollRun.id,
      ])
    );
    if (payslips !== 2) throw new Error(`expected 2, got ${payslips}`);

    const { error } = await admin
      .from('payroll_runs')
      .update({ status: 'approved' })
      .eq('id', payrollRun.id);
    if (error) throw new Error(`approve fixture: ${error.message}`);

    const update = await asUser(accountantId, () =>
      client.query('UPDATE public.payslips SET deductions_paisa = 0 WHERE id = $1', [
        teacherPayslipId,
      ])
    );
    if (update.rowCount !== 0) {
      throw new Error(`expected 0 rows updated after approval, got ${update.rowCount}`);
    }
  });

  await run('admin reads recruitment postings and applicants', async () => {
    const posting = await asUser(adminId, () =>
      countRows('SELECT count(*)::int AS count FROM public.job_postings WHERE id = $1', [
        jobPosting.id,
      ])
    );
    const applicants = await asUser(adminId, () =>
      countRows('SELECT count(*)::int AS count FROM public.job_applicants WHERE posting_id = $1', [
        jobPosting.id,
      ])
    );
    if (posting !== 1 || applicants !== 2) {
      throw new Error(`posting=${posting} (expected 1), applicants=${applicants} (expected 2)`);
    }
  });

  await run('admin evaluates applicants through the pipeline', async () => {
    const update = await asUser(adminId, () =>
      client.query(
        "UPDATE public.job_applicants SET stage = 'interviewed', rating = 5 WHERE id = $1",
        [applicantRows[0].id]
      )
    );
    if (update.rowCount !== 1) {
      throw new Error(`expected 1 row updated, got ${update.rowCount}`);
    }
  });

  await run('admin reads groups, messages, and live sessions', async () => {
    const groups = await asUser(adminId, () =>
      countRows("SELECT count(*)::int AS count FROM public.study_groups WHERE name LIKE 'RLS %'")
    );
    const messages = await asUser(adminId, () =>
      countRows(
        'SELECT count(*)::int AS count FROM public.study_group_messages WHERE group_id = $1',
        [groupA.id]
      )
    );
    const live = await asUser(adminId, () =>
      countRows('SELECT count(*)::int AS count FROM public.live_sessions WHERE id = $1', [
        liveSession.id,
      ])
    );
    if (groups !== 2 || messages !== 1 || live !== 1) {
      throw new Error(`groups=${groups}, messages=${messages}, live=${live} (expected 2/1/1)`);
    }
  });

  await run('admin updates live session status', async () => {
    const update = await asUser(adminId, () =>
      client.query("UPDATE public.live_sessions SET status = 'live' WHERE id = $1", [
        liveSession.id,
      ])
    );
    if (update.rowCount !== 1) {
      throw new Error(`expected 1 row updated, got ${update.rowCount}`);
    }
  });

  // ---- Anonymous -----------------------------------------------------
  await run('anonymous users see no rows', async () => {
    const students = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.students')
    );
    const roles = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.user_roles')
    );
    if (students !== 0 || roles !== 0)
      throw new Error(`students=${students}, user_roles=${roles} (expected 0/0)`);
  });

  await run('anonymous users see no fee rows', async () => {
    const invoices = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.student_invoices')
    );
    const payments = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.fee_payments')
    );
    if (invoices !== 0 || payments !== 0)
      throw new Error(`invoices=${invoices}, payments=${payments} (expected 0/0)`);
  });

  await run('anonymous users see no learning rows', async () => {
    const assessments = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.assessments')
    );
    const resources = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.learning_resources')
    );
    if (assessments !== 0 || resources !== 0)
      throw new Error(`assessments=${assessments}, resources=${resources} (expected 0/0)`);
  });

  await run('anonymous users see no announcements', async () => {
    const count = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.announcements')
    );
    if (count !== 0) throw new Error(`expected 0, got ${count}`);
  });

  await run('anonymous users see no payroll rows', async () => {
    const payslips = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.payslips')
    );
    const runs = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.payroll_runs')
    );
    const profiles = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.salary_profiles')
    );
    if (payslips !== 0 || runs !== 0 || profiles !== 0) {
      throw new Error(`payslips=${payslips}, runs=${runs}, profiles=${profiles} (expected 0/0/0)`);
    }
  });

  await run('anonymous users see no recruitment rows', async () => {
    const postings = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.job_postings')
    );
    const applicants = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.job_applicants')
    );
    if (postings !== 0 || applicants !== 0) {
      throw new Error(`postings=${postings}, applicants=${applicants} (expected 0/0)`);
    }
  });

  await run('anonymous users see no group or live rows', async () => {
    const groups = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.study_groups')
    );
    const messages = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.study_group_messages')
    );
    const live = await asAnon(() =>
      countRows('SELECT count(*)::int AS count FROM public.live_sessions')
    );
    if (groups !== 0 || messages !== 0 || live !== 0) {
      throw new Error(`groups=${groups}, messages=${messages}, live=${live} (expected 0/0/0)`);
    }
  });
}

let setupError = null;
try {
  await main();
} catch (error) {
  setupError = error;
} finally {
  await cleanup();
  try {
    await client.end();
  } catch {
    // ignore
  }
}

if (setupError) {
  console.error(`\nSetup failed: ${setupError.message}`);
  process.exit(1);
}

for (const result of results) {
  const status = result.ok ? 'PASS' : 'FAIL';
  const detail = !result.ok && result.detail ? ` — ${result.detail}` : '';
  console.log(`${status}  ${result.name}${detail}`);
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} RLS checks passed`);

if (failed.length > 0) {
  process.exit(1);
}
