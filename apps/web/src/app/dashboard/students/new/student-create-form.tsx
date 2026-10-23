'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Copy, Check, KeyRound } from 'lucide-react';
import { studentCreateSchema, type StudentCreateInput } from '@jeb/shared/schemas';
import { GENDERS } from '@jeb/shared/constants';
import type { ClassOption, SectionOption } from '@/lib/data/reference';
import type { CampusOption } from '@/lib/data/users';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';

const selectClasses =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

function CredentialsReveal({
  username,
  password,
  studentId,
}: {
  username: string;
  password: string;
  studentId: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-lg border border-brand-green-200 bg-brand-green-50 p-4">
      <p className="text-sm font-medium text-brand-green-800">
        Student account created for @{username} — share this temporary password now, it will not be
        shown again.
      </p>
      <div className="mt-2 flex items-center gap-2">
        <code className="flex-1 rounded-md border border-brand-green-200 bg-white px-3 py-2 font-mono text-sm">
          {password}
        </code>
        <Button variant="secondary" size="sm" onClick={copy}>
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p className="mt-2 text-xs text-brand-green-700">
        The student must change this password on first sign-in.
      </p>
      {studentId ? (
        <Link
          href={`/dashboard/students/${studentId}`}
          className="mt-2 inline-block text-sm font-medium text-brand-green-800 underline"
        >
          Open student record
        </Link>
      ) : null}
    </div>
  );
}

export function StudentCreateForm({
  classes,
  sections,
  yearName,
  yearId,
  canCreateAccount,
  campuses,
  campusLocked,
}: {
  classes: ClassOption[];
  sections: SectionOption[];
  yearName: string | null;
  yearId: string | null;
  canCreateAccount: boolean;
  campuses: CampusOption[];
  campusLocked: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<{
    username: string;
    password: string;
    studentId: string;
  } | null>(null);
  const [enrollNow, setEnrollNow] = useState(Boolean(yearName && yearId));
  const [createAccount, setCreateAccount] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StudentCreateInput>({
    resolver: zodResolver(studentCreateSchema),
    shouldUnregister: true,
    defaultValues: {
      campusId: !campusLocked && campuses.length === 1 ? campuses[0].id : '',
      gender: '',
      enrollment: yearId ? { academicYearId: yearId } : undefined,
    },
  });

  const selectedClassId = watch('enrollment.classId');
  const selectedCampusId = watch('campusId');
  const visibleSections =
    !campusLocked && selectedCampusId
      ? sections.filter(
          (section) => section.campusId === null || section.campusId === selectedCampusId
        )
      : sections;
  const classOptions = selectedClassId
    ? visibleSections.filter((section) => section.classId === selectedClassId)
    : [];

  async function onSubmit(values: StudentCreateInput) {
    setError(null);
    setCredentials(null);

    if (!campusLocked && !values.campusId) {
      setError('Select a campus for this student.');
      return;
    }

    const payload = {
      ...values,
      enrollment: enrollNow ? values.enrollment : undefined,
      account: createAccount ? values.account : undefined,
    };

    const response = await fetch('/api/v1/students', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const body = await response.json().catch(() => null);

    if (!response.ok) {
      setError(body?.error?.message ?? 'Could not register the student.');
      return;
    }

    if (body?.data?.tempPassword && body?.data?.username) {
      setCredentials({
        username: body.data.username,
        password: body.data.tempPassword,
        studentId: body.data.studentId,
      });
      reset();
      return;
    }

    router.push(`/dashboard/students/${body.data.studentId}`);
  }

  return (
    <div className="space-y-4">
      {credentials ? <CredentialsReveal {...credentials} /> : null}

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Card>
          <CardHeader title="Student details" description="Identity and guardian information." />
          <div className="grid gap-4 sm:grid-cols-2">
            {!campusLocked && campuses.length > 0 ? (
              <div>
                <Label htmlFor="campus">Campus</Label>
                <select id="campus" className={selectClasses} {...register('campusId')}>
                  {campuses.length === 1 ? (
                    <option value={campuses[0].id}>{campuses[0].name}</option>
                  ) : (
                    <>
                      <option value="">Select campus</option>
                      {campuses.map((campus) => (
                        <option key={campus.id} value={campus.id}>
                          {campus.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
                <FieldError>{errors.campusId?.message}</FieldError>
              </div>
            ) : null}
            <div>
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" placeholder="Ali Raza" {...register('fullName')} />
              <FieldError>{errors.fullName?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="gender">Gender (optional)</Label>
              <select id="gender" className={selectClasses} {...register('gender')}>
                <option value="">Not specified</option>
                {GENDERS.map((gender) => (
                  <option key={gender} value={gender}>
                    {gender.charAt(0).toUpperCase() + gender.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="dob">Date of birth (optional)</Label>
              <Input id="dob" type="date" {...register('dob')} />
              <FieldError>{errors.dob?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="admissionDate">Admission date (optional)</Label>
              <Input id="admissionDate" type="date" {...register('admissionDate')} />
              <FieldError>{errors.admissionDate?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="studentCode">Student code (optional)</Label>
              <Input id="studentCode" placeholder="Auto-generated" {...register('studentCode')} />
              <FieldError>{errors.studentCode?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="admissionNo">Admission no. (optional)</Label>
              <Input
                id="admissionNo"
                placeholder="Same as student code"
                {...register('admissionNo')}
              />
              <FieldError>{errors.admissionNo?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="guardianName">Guardian name (optional)</Label>
              <Input id="guardianName" placeholder="Raza Khan" {...register('guardianName')} />
              <FieldError>{errors.guardianName?.message}</FieldError>
            </div>
            <div>
              <Label htmlFor="guardianPhone">Guardian phone (optional)</Label>
              <Input
                id="guardianPhone"
                type="tel"
                placeholder="+92 300 0000000"
                {...register('guardianPhone')}
              />
              <FieldError>{errors.guardianPhone?.message}</FieldError>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="guardianEmail">Guardian email (optional)</Label>
              <Input
                id="guardianEmail"
                type="email"
                placeholder="guardian@email.com"
                {...register('guardianEmail')}
              />
              <FieldError>{errors.guardianEmail?.message}</FieldError>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="address">Address (optional)</Label>
              <Input
                id="address"
                placeholder="House 1, Street 2, Lahore"
                {...register('address')}
              />
              <FieldError>{errors.address?.message}</FieldError>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Enrollment"
            description={
              yearName
                ? `Enroll into the current academic year (${yearName}).`
                : 'No current academic year is configured.'
            }
          />
          {yearName ? (
            <>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={enrollNow}
                  onChange={(event) => setEnrollNow(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Enroll now
              </label>
              {enrollNow ? (
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="enrollment-class">Class</Label>
                    <select
                      id="enrollment-class"
                      className={selectClasses}
                      {...register('enrollment.classId')}
                    >
                      <option value="">Select class</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                    <FieldError>{errors.enrollment?.classId?.message}</FieldError>
                  </div>
                  <div>
                    <Label htmlFor="enrollment-section">Section</Label>
                    <select
                      id="enrollment-section"
                      className={selectClasses}
                      disabled={!selectedClassId}
                      {...register('enrollment.sectionId')}
                    >
                      <option value="">Select section</option>
                      {classOptions.map((section) => (
                        <option key={section.id} value={section.id}>
                          {section.name}
                        </option>
                      ))}
                    </select>
                    <FieldError>{errors.enrollment?.sectionId?.message}</FieldError>
                  </div>
                  <div>
                    <Label htmlFor="enrollment-roll">Roll number</Label>
                    <Input
                      id="enrollment-roll"
                      type="number"
                      min={1}
                      {...register('enrollment.rollNumber')}
                    />
                    <FieldError>{errors.enrollment?.rollNumber?.message}</FieldError>
                  </div>
                  <input type="hidden" {...register('enrollment.academicYearId')} aria-hidden />
                </div>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-slate-500">
              Configure an academic year before enrolling students.
            </p>
          )}
        </Card>

        {canCreateAccount ? (
          <Card>
            <CardHeader
              title="Student login (optional)"
              description="Create a JEB OS account so the student can sign in."
            />
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={createAccount}
                onChange={(event) => setCreateAccount(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Create a login account
            </label>
            {createAccount ? (
              <div className="mt-4 sm:max-w-xs">
                <Label htmlFor="account-username">Username</Label>
                <Input
                  id="account-username"
                  autoCapitalize="none"
                  placeholder="e.g. ali.raza"
                  {...register('account.username')}
                />
                <FieldError>{errors.account?.username?.message}</FieldError>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                  <KeyRound className="h-3 w-3" aria-hidden />A temporary password is shown once
                  after saving.
                </p>
              </div>
            ) : null}
          </Card>
        ) : null}

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Registering…' : 'Register student'}
          </Button>
          <Link href="/dashboard/students" className="text-sm text-slate-500 hover:text-royal-700">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
