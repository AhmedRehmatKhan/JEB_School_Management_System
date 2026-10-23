'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Pencil, X } from 'lucide-react';
import { studentUpdateSchema, type StudentUpdateInput } from '@jeb/shared/schemas';
import { GENDERS, STUDENT_STATUSES } from '@jeb/shared/constants';
import type { StudentDetail } from '@/lib/data/students';
import { Card, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldError, Input, Label } from '@/components/ui/input';

const selectClasses =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-bright-500 focus:ring-2 focus:ring-bright-500/15 focus:outline-none';

export function StudentEditForm({
  student,
  canEdit,
}: {
  student: StudentDetail;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StudentUpdateInput>({
    resolver: zodResolver(studentUpdateSchema),
    defaultValues: {
      fullName: student.fullName,
      gender: student.gender ?? '',
      dob: student.dob ?? '',
      guardianName: student.guardianName ?? '',
      guardianPhone: student.guardianPhone ?? '',
      guardianEmail: student.guardianEmail ?? '',
      address: student.address ?? '',
      status: student.status,
    },
  });

  async function onSubmit(values: StudentUpdateInput) {
    setError(null);

    const response = await fetch(`/api/v1/students/${student.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error?.message ?? 'Could not update the student.');
      return;
    }

    setEditing(false);
    router.refresh();
  }

  if (!editing) {
    return (
      <Card>
        <CardHeader
          title="Student details"
          action={
            canEdit ? (
              <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                <Pencil className="h-3.5 w-3.5" aria-hidden />
                Edit
              </Button>
            ) : undefined
          }
        />
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">Full name</dt>
            <dd className="text-slate-900">{student.fullName}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Gender</dt>
            <dd className="capitalize text-slate-900">{student.gender ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Date of birth</dt>
            <dd className="text-slate-900">{student.dob ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Status</dt>
            <dd className="capitalize text-slate-900">{student.status}</dd>
          </div>
        </dl>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader
        title="Edit student"
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              reset();
              setEditing(false);
            }}
          >
            <X className="h-3.5 w-3.5" aria-hidden />
            Cancel
          </Button>
        }
      />
      {error ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="edit-fullName">Full name</Label>
          <Input id="edit-fullName" {...register('fullName')} />
          <FieldError>{errors.fullName?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="edit-gender">Gender</Label>
          <select id="edit-gender" className={selectClasses} {...register('gender')}>
            <option value="">Not specified</option>
            {GENDERS.map((gender) => (
              <option key={gender} value={gender}>
                {gender.charAt(0).toUpperCase() + gender.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="edit-dob">Date of birth</Label>
          <Input id="edit-dob" type="date" {...register('dob')} />
          <FieldError>{errors.dob?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="edit-status">Status</Label>
          <select id="edit-status" className={selectClasses} {...register('status')}>
            {STUDENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
          <FieldError>{errors.status?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="edit-guardianName">Guardian name</Label>
          <Input id="edit-guardianName" {...register('guardianName')} />
          <FieldError>{errors.guardianName?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="edit-guardianPhone">Guardian phone</Label>
          <Input id="edit-guardianPhone" type="tel" {...register('guardianPhone')} />
          <FieldError>{errors.guardianPhone?.message}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="edit-guardianEmail">Guardian email</Label>
          <Input id="edit-guardianEmail" type="email" {...register('guardianEmail')} />
          <FieldError>{errors.guardianEmail?.message}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="edit-address">Address</Label>
          <Input id="edit-address" {...register('address')} />
          <FieldError>{errors.address?.message}</FieldError>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Card>
  );
}
