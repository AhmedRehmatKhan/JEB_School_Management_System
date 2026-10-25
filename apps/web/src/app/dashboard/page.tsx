import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowUpRight,
  BarChart3,
  CalendarCheck2,
  GraduationCap,
  Layers,
  MessagesSquare,
  School,
  Users,
  Video,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { getFeesSummary } from '@/lib/data/fees';
import { cn } from '@/lib/cn';
import { formatCurrency, formatDate } from '@jeb/shared/utils';
import { Card, Badge } from '@/components/ui/card';
import { SchoolScene } from '@/components/illustrations/school-scenes';
import { resolveCampusIdentity } from '@/lib/campus';

export const metadata: Metadata = {
  title: 'Overview',
};

interface OverviewCard {
  label: string;
  value: number | string | null;
  icon: LucideIcon;
  href?: string;
}

async function getCount(
  table: 'students' | 'classes' | 'sections' | 'user_roles',
  options?: {
    column?: string;
    value?: string;
    campusId?: string | null;
    columnIn?: { column: string; values: string[] };
  }
): Promise<number | null> {
  const supabase = await createClient();
  let query = supabase.from(table).select('id', { count: 'exact', head: true });

  if (options?.column && options.value) {
    query = query.eq(options.column, options.value);
  }
  if (options?.campusId) {
    query = query.eq('campus_id', options.campusId);
  }
  if (options?.columnIn) {
    query = query.in(options.columnIn.column, options.columnIn.values);
  }

  const { count, error } = await query;
  if (error) return null;
  return count ?? 0;
}

async function getStaffCount(campusId: string | null): Promise<number | null> {
  if (!campusId) {
    return getCount('user_roles', {
      columnIn: { column: 'role', values: ['admin', 'accountant', 'teacher'] },
    });
  }

  const supabase = await createClient();
  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('campus_id', campusId);

  if (error) return null;
  if (!profiles || profiles.length === 0) return 0;

  const { count, error: roleError } = await supabase
    .from('user_roles')
    .select('id', { count: 'exact', head: true })
    .in(
      'user_id',
      profiles.map((profile) => profile.id)
    )
    .in('role', ['admin', 'accountant', 'teacher']);

  return roleError ? null : (count ?? 0);
}

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const supabase = await createClient();
  const identity = resolveCampusIdentity(user.campus);
  const campusId = user.campus?.id ?? null;

  const [studentCount, classCount, sectionCount, staffCount, academicYear] = await Promise.all([
    can(user, 'students.read')
      ? getCount('students', { column: 'status', value: 'active', campusId })
      : null,
    can(user, 'academics.read') ? getCount('classes') : null,
    can(user, 'academics.read') ? getCount('sections') : null,
    can(user, 'users.read') ? getStaffCount(campusId) : null,
    supabase
      .from('academic_years')
      .select('name, starts_on, ends_on')
      .eq('is_current', true)
      .maybeSingle(),
  ]);

  const currentYear = academicYear.data;

  const feesSummary =
    isStaff(user) && can(user, 'fees.read')
      ? await getFeesSummary({ userId: user.id, roles: user.roles })
      : null;

  const cards: OverviewCard[] = [
    {
      label: 'Active students',
      value: studentCount,
      icon: GraduationCap,
      href: isStaff(user) && can(user, 'students.read') ? '/dashboard/students' : undefined,
    },
    {
      label: 'Classes',
      value: classCount,
      icon: Layers,
    },
    {
      label: 'Sections',
      value: sectionCount,
      icon: School,
    },
    {
      label: 'Staff accounts',
      value: staffCount,
      icon: Users,
    },
  ];

  if (feesSummary) {
    cards.push({
      label: 'Outstanding fees',
      value: formatCurrency(feesSummary.outstandingPaisa),
      icon: Wallet,
      href: '/dashboard/fees',
    });
  }

  const shortcuts = [
    {
      href: '/dashboard/attendance',
      label: 'Take attendance',
      description: 'Mark today’s register.',
      icon: CalendarCheck2,
      allowed: can(user, 'attendance.student.record'),
    },
    {
      href: '/dashboard/students',
      label: 'Student directory',
      description: 'Search and enroll students.',
      icon: GraduationCap,
      allowed: isStaff(user) && can(user, 'students.read'),
    },
    {
      href: '/dashboard/fees',
      label: 'Fees & invoices',
      description: 'Issue invoices and record payments.',
      icon: Wallet,
      allowed: Boolean(feesSummary),
    },
    {
      href: '/dashboard/reports',
      label: 'Reports',
      description: 'Attendance, academics, and finance.',
      icon: BarChart3,
      allowed:
        can(user, 'reports.attendance') ||
        can(user, 'reports.academic') ||
        can(user, 'reports.financial') ||
        can(user, 'reports.staff'),
    },
    {
      href: '/dashboard/groups',
      label: 'Study groups',
      description: 'Catch up on class discussions.',
      icon: MessagesSquare,
      allowed: can(user, 'groups.read'),
    },
    {
      href: '/dashboard/live',
      label: 'Live classes',
      description: 'Join scheduled online lessons.',
      icon: Video,
      allowed: can(user, 'live.join'),
    },
  ]
    .filter((shortcut) => shortcut.allowed)
    .slice(0, 4);

  const today = new Date().toLocaleDateString('en-PK', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-[1.75rem] border border-slate-200/90 bg-white shadow-card">
        <span aria-hidden className="uniform-stripe absolute inset-x-0 top-0 z-20 h-1" />
        <div className="grid lg:grid-cols-[1.02fr_0.98fr]">
          <div className="relative z-10 px-6 pb-6 pt-7 sm:px-8 sm:pb-8 sm:pt-9">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
                <Image
                  src="/brand/jeb-os-mark.png"
                  alt=""
                  width={36}
                  height={36}
                  className="h-8 w-8 object-contain"
                  aria-hidden
                />
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-royal-700">
                {identity.name}
              </span>
              <span className="h-1 w-1 rounded-full bg-brass-500" aria-hidden />
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Academic overview
              </span>
            </div>

            <h1 className="mt-5 max-w-xl font-display text-[2.25rem] font-extrabold leading-[1.02] tracking-tight text-slate-900 sm:text-[2.8rem]">
              Welcome back, {user.profile.full_name.split(' ')[0]}.
            </h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-slate-500">{identity.heroCopy}</p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-paper-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                <span className="h-1.5 w-1.5 rounded-full bg-bright-500" />
                {today}
              </span>
              {currentYear ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-brand-green-200 bg-brand-green-50 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-green-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-green-500" />
                  Session {currentYear.name}
                </span>
              ) : null}
            </div>
          </div>

          <div className="relative min-h-[220px] overflow-hidden bg-bright-50 sm:min-h-[270px] lg:min-h-0">
            <SchoolScene
              variant="campus"
              audience={identity.audience}
              preserveAspectRatio="xMidYMax slice"
              className="absolute inset-0 h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-white via-transparent to-transparent lg:bg-gradient-to-r" />
            <div className="absolute bottom-3 left-3 rounded-full border border-white/80 bg-white/90 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-royal-700 shadow-sm backdrop-blur">
              {identity.loginBadge}
            </div>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 px-5 py-3.5">
          <p className="eyebrow text-brass-600">This session at a glance</p>
          <p className="text-[11px] font-medium text-slate-400">Live from the school register</p>
        </div>
        <div
          className={cn(
            'grid grid-cols-2 gap-px bg-slate-200/70 sm:grid-cols-3',
            cards.length > 4 ? 'lg:grid-cols-5' : 'lg:grid-cols-4'
          )}
        >
          {cards.map((card, index) => {
            const spanFull = cards.length % 2 === 1 && index === cards.length - 1;
            const highlighted = index === 0;
            const content = (
              <>
                <div className="flex items-start justify-between gap-3">
                  <p
                    className={cn(
                      'text-[10px] font-bold uppercase leading-5 tracking-[0.14em]',
                      highlighted ? 'text-white/60' : 'text-slate-500'
                    )}
                  >
                    {card.label}
                  </p>
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-150 group-hover:translate-x-0.5',
                      highlighted
                        ? 'bg-white/10 text-bright-200'
                        : 'border border-slate-200 bg-slate-50 text-slate-500'
                    )}
                  >
                    <card.icon className="h-4 w-4" aria-hidden />
                  </span>
                </div>
                <p
                  className={cn(
                    'mt-auto pt-6 font-ledger font-semibold leading-none tracking-tight',
                    highlighted ? 'text-white' : 'text-slate-900',
                    typeof card.value === 'string' && card.value.length > 9
                      ? 'text-lg'
                      : 'text-[1.7rem]'
                  )}
                >
                  {card.value === null ? '—' : card.value}
                </p>
              </>
            );

            const classes = cn(
              'group relative flex min-h-[128px] flex-col bg-white p-4 sm:p-5',
              spanFull && 'col-span-2 sm:col-span-1',
              highlighted && 'bg-royal-700',
              card.href &&
                !highlighted &&
                'cursor-pointer transition-colors duration-150 hover:bg-bright-50 focus-visible:bg-bright-50 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-bright-600'
            );

            return card.href ? (
              <Link key={card.label} href={card.href} className={classes}>
                {content}
              </Link>
            ) : (
              <div key={card.label} className={classes}>
                {content}
              </div>
            );
          })}
        </div>
      </section>

      {shortcuts.length > 0 ? (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200/70 px-5 py-4">
            <div>
              <p className="eyebrow text-brass-600">Shortcuts</p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-slate-900">
                Back to the day
              </h2>
            </div>
            <p className="text-xs text-slate-400">Tuned to your role</p>
          </div>
          <div className="grid gap-px bg-slate-200/60 sm:grid-cols-2 lg:grid-cols-4">
            {shortcuts.map((shortcut) => (
              <Link
                key={shortcut.href}
                href={shortcut.href}
                className="group flex cursor-pointer items-start gap-3 bg-white p-5 transition-colors duration-150 hover:bg-bright-50 focus-visible:bg-bright-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bright-600"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-bright-100 bg-bright-50 text-royal-700 transition-[background-color,border-color,transform] duration-150 group-hover:border-royal-200 group-hover:bg-white group-hover:scale-105">
                  <shortcut.icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold tracking-tight text-slate-900">
                    {shortcut.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                    {shortcut.description}
                  </span>
                </span>
                <ArrowUpRight
                  className="ml-auto h-4 w-4 shrink-0 text-slate-300 transition-[color,transform] duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-royal-700"
                  aria-hidden
                />
              </Link>
            ))}
          </div>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <Card className="relative overflow-hidden p-0">
          <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-royal-700" />
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 pl-6 sm:p-6 sm:pl-7">
            <div>
              <p className="eyebrow text-brass-600">Academic session</p>
              {currentYear ? (
                <>
                  <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-slate-900">
                    {currentYear.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {formatDate(currentYear.starts_on)} — {formatDate(currentYear.ends_on)}
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-500">
                  No current academic year has been set up yet.
                </p>
              )}
            </div>
            {currentYear ? (
              <Badge tone="green">Active</Badge>
            ) : (
              <Badge tone="amber">Pending setup</Badge>
            )}
          </div>
        </Card>

        <Card className="relative overflow-hidden p-0">
          <div className="grid h-full sm:grid-cols-[1fr_150px]">
            <div className="p-5">
              <p className="eyebrow text-brass-600">{identity.label}</p>
              <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-slate-900">
                Dress code
              </h2>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                {identity.dressCode}, worn with the JEB crest.
              </p>
              <div className="mt-3 flex items-center gap-2 text-[10px] font-semibold text-slate-500">
                {identity.audience !== 'girls' ? (
                  <>
                    <span className="h-3.5 w-3.5 rounded-sm bg-uniform-blue ring-1 ring-royal-200" />
                    <span className="h-3.5 w-3.5 rounded-sm bg-uniform-brown ring-1 ring-cocoa-200" />
                  </>
                ) : null}
                {identity.audience !== 'boys' ? (
                  <>
                    <span className="h-3.5 w-3.5 rounded-sm bg-uniform-rose ring-1 ring-royal-200" />
                    <span className="h-3.5 w-3.5 rounded-sm bg-uniform-white ring-1 ring-cocoa-200" />
                  </>
                ) : null}
                <span className="flex h-4 w-4 items-center justify-center rounded bg-white ring-1 ring-slate-200">
                  <Image
                    src="/brand/jeb-os-mark.png"
                    alt=""
                    width={12}
                    height={12}
                    className="h-3 w-3 object-contain"
                    aria-hidden
                  />
                </span>
                <span className="ml-1 uppercase tracking-[0.12em]">One standard</span>
              </div>
            </div>
            <div className="relative min-h-[120px] overflow-hidden bg-bright-50">
              <SchoolScene
                variant="uniform"
                audience={identity.audience}
                preserveAspectRatio="xMidYMid slice"
                className="absolute inset-0 h-full w-full"
              />
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
