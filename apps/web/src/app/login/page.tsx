import type { Metadata } from 'next';
import Image from 'next/image';
import { Suspense } from 'react';
import { BrandMark } from '@/components/brand-mark';
import { SchoolScene } from '@/components/illustrations/school-scenes';
import { JEB_GROUP, MAWBC, MINGC } from '@/lib/campus';
import { LoginForm } from './login-form';

export const metadata: Metadata = {
  title: 'Sign in',
};

export default function LoginPage() {
  return (
    <main className="min-h-screen p-3 sm:p-4 lg:p-5">
      <div className="mx-auto grid min-h-[calc(100vh-1.5rem)] max-w-[1500px] overflow-hidden rounded-[1.75rem] border border-slate-200/80 bg-white shadow-lift sm:min-h-[calc(100vh-2rem)] lg:min-h-[calc(100vh-2.5rem)] lg:grid-cols-[1.06fr_0.94fr]">
        <section className="relative hidden overflow-hidden bg-royal-950 p-8 lg:flex lg:flex-col lg:justify-between xl:p-11">
          <Image
            src="/backgrounds/login-campus.jpg"
            alt=""
            fill
            priority
            className="object-cover opacity-35 mix-blend-luminosity"
            sizes="50vw"
            aria-hidden
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-royal-950/90 via-royal-900/70 to-royal-950/95"
          />
          <span aria-hidden className="uniform-stripe absolute inset-x-0 top-0 z-10 h-1" />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:linear-gradient(rgb(255_255_255)_1px,transparent_1px),linear-gradient(90deg,rgb(255_255_255)_1px,transparent_1px)] [background-size:32px_32px]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-40 top-1/4 h-[38rem] w-[38rem] rounded-full border border-white/[0.06]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-24 top-1/3 h-[27rem] w-[27rem] rounded-full border border-bright-400/10"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(50rem_30rem_at_20%_110%,rgb(4_137_225_/_0.2),transparent_60%)]"
          />

          <div className="relative flex items-start justify-between gap-6">
            <BrandMark tone="light" size="lg" eager identity={JEB_GROUP} />
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/75">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-green-400" />
              Two campuses
            </span>
          </div>

          <div className="relative mt-8 max-w-xl xl:mt-10 motion-safe:animate-[reveal_0.55s_cubic-bezier(0.22,1,0.36,1)_0.12s_both]">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-bright-300">
              JEB OS · Campus portal
            </p>
            <h1 className="mt-4 font-display text-[2.7rem] font-extrabold leading-[1.02] tracking-tight text-paper-50 xl:text-[3.35rem]">
              Every child known.
              <br />
              Every day{' '}
              <span className="relative inline-block text-bright-300">
                accounted for.
                <span
                  aria-hidden
                  className="absolute -bottom-1 left-0 h-1.5 w-full rounded-full bg-brass-400/70"
                />
              </span>
            </h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-white/60">
              Attendance, fees, results, and campus communication — one clear view for the boys and
              girls campuses.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-bright-50 shadow-[0_30px_70px_-35px_rgba(0,0,0,0.9)]">
                <SchoolScene
                  variant="campus"
                  audience={MAWBC.audience}
                  preserveAspectRatio="xMidYMax slice"
                  className="h-[150px] w-full sm:h-[178px] xl:h-[205px]"
                />
                <div className="absolute left-3 top-3 rounded-full bg-white/92 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-royal-700 shadow-sm backdrop-blur">
                  MAWBC
                </div>
                <div className="absolute inset-x-3 bottom-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                    Boys campus
                  </p>
                  <p className="mt-0.5 text-[9px] font-medium text-white/80 [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                    Blue · Brown
                  </p>
                </div>
              </div>

              <div
                data-campus={MINGC.theme}
                className="relative overflow-hidden rounded-2xl border border-white/10 bg-bright-50 shadow-[0_30px_70px_-35px_rgba(0,0,0,0.9)]"
              >
                <SchoolScene
                  variant="campus"
                  audience={MINGC.audience}
                  preserveAspectRatio="xMidYMax slice"
                  className="h-[150px] w-full sm:h-[178px] xl:h-[205px]"
                />
                <div className="absolute left-3 top-3 rounded-full bg-white/92 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-royal-700 shadow-sm backdrop-blur">
                  MINGC
                </div>
                <div className="absolute inset-x-3 bottom-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                    Girls campus
                  </p>
                  <p className="mt-0.5 text-[9px] font-medium text-white/80 [text-shadow:0_1px_8px_rgba(0,0,0,0.55)]">
                    Rose · White
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] font-semibold text-white/55">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm bg-uniform-blue ring-1 ring-white/20" />
                <span className="h-3 w-3 rounded-sm bg-uniform-brown ring-1 ring-white/20" />
                Boys uniform
              </span>
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-sm bg-uniform-rose ring-1 ring-white/20" />
                <span className="h-3 w-3 rounded-sm bg-uniform-white ring-1 ring-white/20" />
                Girls uniform
              </span>
              <span className="flex items-center gap-2">
                <span className="flex h-4 w-4 items-center justify-center rounded bg-white">
                  <Image
                    src="/brand/jeb-os-mark.png"
                    alt=""
                    width={14}
                    height={14}
                    className="h-3.5 w-3.5 object-contain"
                    aria-hidden
                  />
                </span>
                JEB crest
              </span>
            </div>
          </div>

          <div className="relative mt-8 flex items-end justify-between gap-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/65">
                Knowledge · Character · Service
              </p>
              <p className="mt-1.5 text-[10px] text-white/30">Two campuses. One standard.</p>
            </div>
            <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-white/25">
              JEB OS
            </span>
          </div>
        </section>

        <section className="relative flex items-center justify-center bg-paper-50 px-4 py-10 sm:px-8 lg:px-10">
          <div className="w-full max-w-md motion-safe:animate-[reveal_0.5s_cubic-bezier(0.22,1,0.36,1)_0.1s_both]">
            <div className="relative mb-8 overflow-hidden rounded-2xl bg-royal-950 p-5 lg:hidden">
              <span aria-hidden className="uniform-stripe absolute inset-x-0 top-0 h-1" />
              <SchoolScene
                variant="campus"
                audience="both"
                preserveAspectRatio="xMidYMax slice"
                className="pointer-events-none absolute -right-20 -top-8 h-64 w-72 opacity-35"
              />
              <div className="relative">
                <BrandMark tone="light" size="sm" identity={JEB_GROUP} />
                <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-bright-300">
                  Boys & girls campuses
                </p>
                <p className="mt-1 text-sm font-semibold text-white">{JEB_GROUP.dressCode}</p>
              </div>
            </div>

            <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.26em] text-brass-600">
              <span className="h-1.5 w-1.5 rounded-full bg-bright-500" aria-hidden />
              Welcome back
            </p>
            <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-slate-900">
              Sign in to JEB OS
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              Use the username and password issued by your school administrator.
            </p>

            <div className="mt-8">
              <Suspense
                fallback={
                  <div className="h-96 rounded-2xl border border-slate-200 bg-white shadow-card" />
                }
              >
                <LoginForm />
              </Suspense>
            </div>

            <p className="mt-8 border-t border-slate-200 pt-5 text-xs leading-5 text-slate-500">
              Accounts are created by the school administrator. If you cannot sign in, contact the
              school office.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
