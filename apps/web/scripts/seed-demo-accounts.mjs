#!/usr/bin/env node
/**
 * Seeds the demo testing roster for JEB OS.
 *
 * Target: 3 admins · 3 teachers · 5 students · 2 accountants.
 * Admin + the first 2 teachers/students/accountants are assumed to exist
 * (seeded earlier); this script only ensures the missing accounts exist,
 * enrolls the students into their sections, and (re)sets the simple demo
 * passwords so testing is always possible.
 *
 * Idempotent — safe to re-run any time. If an account already exists its
 * password is reset to the documented demo value.
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local.
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
  }
}

for (const file of ['.env.local', '../.env.local']) {
  loadEnvFile(resolve(process.cwd(), file));
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local');
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/*
 * The accounts this script guarantees exist. Everything else in the demo
 * roster (3 admins, usman/sadia teaches, ahmad/ayesha studies) already
 * lives in the database and is left untouched except for password resets
 * documented in the final report.
 */
const ROSTER = [
  {
    username: 'imran.teach',
    password: 'imran123',
    role: 'teacher',
    campusCode: 'MAWBC',
    fullName: 'Imran Khalid',
  },
  {
    username: 'zain.study',
    password: 'zain123',
    role: 'student',
    campusCode: 'MAWBC',
    fullName: 'Zain Ahmad',
    gender: 'male',
    dob: '2012-04-12',
    guardianName: 'Rashid Ahmad',
    guardianPhone: '0300-1112233',
    classLevel: 8,
  },
  {
    username: 'fatima.study',
    password: 'fatima123',
    role: 'student',
    campusCode: 'MINGC',
    fullName: 'Fatima Noor',
    gender: 'female',
    dob: '2013-02-20',
    guardianName: 'Noor Muhammad',
    guardianPhone: '0300-4445566',
    classLevel: 7,
  },
  {
    username: 'hina.study',
    password: 'hina123',
    role: 'student',
    campusCode: 'MINGC',
    fullName: 'Hina Malik',
    gender: 'female',
    dob: '2013-09-05',
    guardianName: 'Tariq Malik',
    guardianPhone: '0300-7778899',
    classLevel: 6,
  },
];

const { data: school, error: schoolError } = await admin
  .from('schools')
  .select('id')
  .eq('code', 'JEB')
  .single();
if (schoolError || !school) throw new Error('Seed data missing: school JEB not found.');

const { data: campusRows, error: campusError } = await admin.from('campuses').select('id, code');
if (campusError) throw campusError;
const campusByCode = Object.fromEntries((campusRows ?? []).map((row) => [row.code, row.id]));

const { data: years, error: yearError } = await admin
  .from('academic_years')
  .select('id, name, is_current')
  .eq('is_current', true)
  .limit(1);
if (yearError) throw yearError;
const year = years?.[0];
if (!year) throw new Error('No current academic year found.');

const { data: users, error: listError } = await admin.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});
if (listError) throw listError;
const userByEmail = new Map((users.users ?? []).map((candidate) => [candidate.email, candidate]));

async function nextStudentCode() {
  const prefix = `JEB-${year.name.slice(0, 4)}-`;
  const { data } = await admin
    .from('students')
    .select('student_code')
    .eq('school_id', school.id)
    .like('student_code', `${prefix}%`)
    .order('student_code', { ascending: false })
    .limit(1)
    .maybeSingle();
  const lastNumber = data ? Number.parseInt(data.student_code.slice(prefix.length), 10) : 0;
  const next = Number.isFinite(lastNumber) ? lastNumber + 1 : 1;
  return `${prefix}${String(next).padStart(4, '0')}`;
}

function pickSection(rows, campusId) {
  return (
    rows.find((row) => row.campus_id === campusId) ??
    rows.find((row) => row.campus_id === null) ??
    null
  );
}

async function nextRollNumber(sectionId) {
  const { data } = await admin
    .from('student_enrollments')
    .select('roll_number')
    .eq('section_id', sectionId)
    .eq('academic_year_id', year.id);
  const used = new Set((data ?? []).map((row) => row.roll_number));
  let roll = 1;
  while (used.has(roll)) roll += 1;
  return roll;
}

for (const account of ROSTER) {
  const email = `${account.username}@jeb.internal`;
  const campusId = account.campusCode ? campusByCode[account.campusCode] : null;

  if (!campusId)
    throw new Error(`Unknown campus code ${account.campusCode} for ${account.username}.`);

  let user = userByEmail.get(email);
  if (user) {
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      password: account.password,
      email_confirm: true,
      ban_duration: 'none',
    });
    if (error) throw error;
    console.log(`exists  ${account.username}  → password reset to ${account.password}`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: account.password,
      email_confirm: true,
      app_metadata: { role: account.role },
    });
    if (error) throw error;
    user = data.user;
    console.log(`created ${account.username}  password ${account.password}`);
  }

  const { error: profileError } = await admin.from('profiles').upsert({
    id: user.id,
    school_id: school.id,
    campus_id: campusId,
    username: account.username,
    full_name: account.fullName,
    status: 'active',
    must_change_password: false,
  });
  if (profileError) throw profileError;

  const { data: existingRole } = await admin
    .from('user_roles')
    .select('id')
    .eq('user_id', user.id)
    .eq('role', account.role)
    .maybeSingle();
  if (!existingRole) {
    const { error: roleError } = await admin
      .from('user_roles')
      .insert({ user_id: user.id, role: account.role });
    if (roleError) throw roleError;
  }

  if (account.role !== 'student') continue;

  // ---- student row ----
  let studentCode;
  const { data: existingStudent } = await admin
    .from('students')
    .select('id, student_code')
    .eq('profile_id', user.id)
    .maybeSingle();
  if (existingStudent) {
    studentCode = existingStudent.student_code;
    const { error: studentUpdate } = await admin
      .from('students')
      .update({ campus_id: campusId, status: 'active' })
      .eq('id', existingStudent.id);
    if (studentUpdate) throw studentUpdate;
  } else {
    studentCode = await nextStudentCode();
    const { data: studentRow, error: studentError } = await admin
      .from('students')
      .insert({
        school_id: school.id,
        campus_id: campusId,
        student_code: studentCode,
        admission_no: studentCode,
        profile_id: user.id,
        full_name: account.fullName,
        gender: account.gender ?? null,
        dob: account.dob ?? null,
        guardian_name: account.guardianName ?? null,
        guardian_phone: account.guardianPhone ?? null,
        admission_date: new Date().toISOString().slice(0, 10),
        status: 'active',
      })
      .select('id')
      .single();
    if (studentError) throw studentError;
    console.log(`student row ${account.fullName} → ${studentCode}`);
  }

  // ---- enrollment ----
  const { data: studentIdRow, error: studentIdError } = await admin
    .from('students')
    .select('id')
    .eq('student_code', studentCode)
    .maybeSingle();
  if (studentIdError) throw studentIdError;

  const { data: alreadyEnrolled } = await admin
    .from('student_enrollments')
    .select('id')
    .eq('student_id', studentIdRow.id)
    .eq('academic_year_id', year.id)
    .maybeSingle();

  if (alreadyEnrolled) {
    console.log(`enrolled ${account.fullName}: already has a ${year.name} enrollment`);
    continue;
  }

  const { data: sections, error: sectionsError } = await admin
    .from('sections')
    .select('id, campus_id, class_id, classes!inner(school_id, level)')
    .eq('classes.school_id', school.id)
    .eq('classes.level', account.classLevel);
  if (sectionsError) throw sectionsError;

  const section = pickSection(sections ?? [], campusId);
  if (!section)
    throw new Error(`No section found for Class ${account.classLevel} on ${account.campusCode}.`);

  const roll = await nextRollNumber(section.id);
  const { error: enrollError } = await admin.from('student_enrollments').insert({
    student_id: studentIdRow.id,
    academic_year_id: year.id,
    class_id: section.class_id,
    section_id: section.id,
    roll_number: roll,
    status: 'active',
  });
  if (enrollError) throw enrollError;
  console.log(
    `enrolled ${account.fullName} → Class ${account.classLevel}, roll ${roll} (${account.campusCode})`
  );
}

console.log('\nDEMO ROSTER COMPLETE');
