import type { Metadata } from 'next';
import { SignOutButton } from '@/components/sign-out-button';
import { BrandMark } from '@/components/brand-mark';

export const metadata: Metadata = {
  title: 'Account suspended',
};

export default function SuspendedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper-100 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <BrandMark size="lg" />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-red-200 bg-red-50">
            <span className="font-display text-2xl text-red-600" aria-hidden>
              !
            </span>
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-brass-600">
            Access paused
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900">
            Account unavailable
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Your account has been suspended or archived. Please contact the school administrator.
          </p>
          <div className="mt-7">
            <SignOutButton className="w-full" />
          </div>
        </div>
      </div>
    </main>
  );
}
