import type { Metadata } from 'next';
import { BrandMark } from '@/components/brand-mark';
import { ChangePasswordForm } from './change-password-form';

export const metadata: Metadata = {
  title: 'Change password',
};

export default function ChangePasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper-100 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <BrandMark size="lg" />
        </div>
        <div className="mb-7 text-center">
          <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-brass-600">
            Security check
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900">
            Set your new password
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            For security, you must change your password before continuing.
          </p>
        </div>
        <ChangePasswordForm />
      </div>
    </main>
  );
}
