import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';

export const metadata: Metadata = {
  title: 'Page not found',
};

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-paper-100">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[linear-gradient(160deg,#00081a_0%,#002a6b_58%,#003387_100%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 top-10 h-96 w-96 rounded-full border border-white/[0.06]"
      />
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-8">
        <Link href="/" className="inline-flex">
          <BrandMark tone="light" size="lg" />
        </Link>

        <div className="flex flex-1 items-center">
          <div className="grid w-full gap-12 lg:grid-cols-[minmax(0,32rem)_1fr] lg:items-center">
            <div className="w-full rounded-2xl border border-slate-200 bg-white p-9 shadow-lift sm:p-11">
              <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-brass-600">
                404 · Off the register
              </p>
              <h1 className="mt-3 font-display text-4xl font-medium tracking-tight text-slate-900">
                This page is not on the timetable.
              </h1>
              <p className="mt-4 text-sm leading-7 text-slate-500">
                The link may be out of date, or the record was moved. Head back to your dashboard
                and pick up where you left off.
              </p>
              <Link
                href="/"
                className="mt-8 inline-flex items-center gap-2 rounded-lg bg-royal-700 px-4 py-2.5 text-sm font-semibold text-paper-50 shadow-sm ring-1 ring-inset ring-white/10 transition-colors hover:bg-royal-800"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Back to JEB OS
              </Link>
            </div>

            <div className="hidden flex-col items-center lg:flex">
              <span className="flex h-60 w-60 rotate-3 items-center justify-center rounded-[2.75rem] border border-slate-200 bg-white p-7 shadow-lift">
                <Image
                  src="/brand/jeb-os-mark.png"
                  alt=""
                  width={224}
                  height={224}
                  className="h-48 w-48 object-contain"
                  aria-hidden
                />
              </span>
              <p className="mt-8 font-display text-lg italic text-slate-500">
                Knowledge · Character · Service
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
