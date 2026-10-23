'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { profileUpdateSchema, type ProfileUpdateInput } from '@jeb/shared/schemas';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldError, Input, Label } from '@/components/ui/input';

export function ProfileForm({ initialValues }: { initialValues: ProfileUpdateInput }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileUpdateInput>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: initialValues,
  });

  async function onSubmit(values: ProfileUpdateInput) {
    setFormError(null);
    setSuccess(false);

    const response = await fetch('/api/v1/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      setFormError(body?.error?.message ?? 'Could not update your profile. Please try again.');
      return;
    }

    setSuccess(true);
    router.refresh();
  }

  return (
    <Card>
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="mb-4">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" autoComplete="name" {...register('fullName')} />
          <FieldError>{errors.fullName?.message}</FieldError>
        </div>

        <div className="mb-4">
          <Label htmlFor="phone">Phone</Label>
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+92 300 0000000"
            {...register('phone')}
          />
          <FieldError>{errors.phone?.message}</FieldError>
        </div>

        <div className="mb-6">
          <Label htmlFor="recoveryEmail">Recovery email</Label>
          <Input
            id="recoveryEmail"
            type="email"
            autoComplete="email"
            placeholder="personal@email.com"
            {...register('recoveryEmail')}
          />
          <FieldError>{errors.recoveryEmail?.message}</FieldError>
          <p className="mt-1 text-xs text-slate-500">
            Used only if you lose access to your account.
          </p>
        </div>

        {formError ? (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </div>
        ) : null}

        {success ? (
          <div className="mb-4 rounded-lg border border-brand-green-200 bg-brand-green-50 px-3 py-2 text-sm text-brand-green-700">
            Profile updated.
          </div>
        ) : null}

        <Button type="submit" disabled={isSubmitting || !isDirty}>
          {isSubmitting ? 'Saving…' : 'Save changes'}
        </Button>
      </form>
    </Card>
  );
}
