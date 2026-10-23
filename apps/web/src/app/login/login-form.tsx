'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { loginSchema, type LoginInput } from '@jeb/shared/schemas';
import { deriveAuthEmail } from '@jeb/shared/utils';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { FieldError, Input, Label } from '@/components/ui/input';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    const supabase = createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email: deriveAuthEmail(values.username),
      password: values.password,
    });

    if (error || !data.user) {
      setFormError('Invalid username or password.');
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('status, must_change_password')
      .eq('id', data.user.id)
      .single();

    if (profileError || !profile) {
      setFormError('Your account is not fully set up. Contact the school administrator.');
      await supabase.auth.signOut();
      return;
    }

    if (profile.status === 'suspended' || profile.status === 'archived') {
      router.replace('/suspended');
      return;
    }

    if (profile.must_change_password) {
      router.replace('/change-password');
      return;
    }

    const next = searchParams.get('next');
    router.replace(next && next.startsWith('/') ? next : '/dashboard');
    router.refresh();
  }

  return (
    <Card className="border-slate-200/80 p-6 shadow-lift sm:p-7">
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="mb-5">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="e.g. ahmad.khan"
            {...register('username')}
          />
          <FieldError>{errors.username?.message}</FieldError>
        </div>

        <div className="mb-6">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••••"
            {...register('password')}
          />
          <FieldError>{errors.password?.message}</FieldError>
        </div>

        {formError ? (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {formError}
          </div>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
    </Card>
  );
}
