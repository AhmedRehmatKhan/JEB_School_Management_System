import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  ArrowUpRight,
  BarChart3,
  CalendarCheck,
  GraduationCap,
  UsersRound,
  Wallet,
} from 'lucide-react';
import { getSessionUser, can } from '@/lib/auth/session';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = {
  title: 'Reports',
};

export default async function ReportsPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const reports = [
    {
      href: '/dashboard/reports/attendance',
      label: 'Attendance report',
      description: 'Attendance rates by section for a date range.',
      icon: CalendarCheck,
      allowed: can(user, 'reports.attendance'),
    },
    {
      href: '/dashboard/reports/financial',
      label: 'Financial report',
      description: 'Billed, collected, and outstanding amounts by class.',
      icon: Wallet,
      allowed: can(user, 'reports.financial'),
    },
    {
      href: '/dashboard/reports/academic',
      label: 'Academic report',
      description: 'Assessment performance by subject for the current year.',
      icon: GraduationCap,
      allowed: can(user, 'reports.academic'),
    },
    {
      href: '/dashboard/reports/staff',
      label: 'Staff report',
      description: 'Accounts by role/status plus 30-day staff attendance.',
      icon: UsersRound,
      allowed: can(user, 'reports.staff'),
    },
  ].filter((report) => report.allowed);

  if (reports.length === 0) {
    redirect('/dashboard');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Reports"
        description="Read-only summaries across attendance, fees, academics, and staff."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {reports.map((report, index) => {
          const Icon = report.icon;
          return (
            <Link key={report.href} href={report.href} className="group block">
              <Card className="flex h-full flex-col p-5 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-royal-200 group-hover:shadow-lift">
                <div className="flex items-start justify-between gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 transition-colors group-hover:border-royal-200 group-hover:bg-royal-50 group-hover:text-royal-700">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-display text-sm font-semibold text-brass-600">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <div className="mt-5">
                  <h2 className="font-display text-lg font-semibold tracking-tight text-slate-900">
                    {report.label}
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-500">{report.description}</p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-royal-700">
                  Open report
                  <ArrowUpRight
                    className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </Card>
            </Link>
          );
        })}
      </div>

      <p className="flex items-center gap-2 text-xs text-slate-400">
        <BarChart3 className="h-3.5 w-3.5" aria-hidden />
        Reports respect your role scope — teachers see their own sections only.
      </p>
    </div>
  );
}
