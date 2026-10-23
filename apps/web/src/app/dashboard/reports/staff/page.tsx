import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can } from '@/lib/auth/session';
import { getStaffSummary } from '@/lib/data/reports';
import { Badge, Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = {
  title: 'Staff report',
};

const statusTones: Record<string, 'green' | 'amber' | 'slate' | 'red'> = {
  active: 'green',
  invited: 'amber',
  suspended: 'red',
  archived: 'slate',
};

export default async function StaffReportPage() {
  const user = await getSessionUser();
  if (!user) return null;
  if (!can(user, 'reports.staff')) redirect('/dashboard/reports');

  const summary = await getStaffSummary({ userId: user.id, roles: user.roles });
  const attendanceRate =
    summary.attendance.total > 0
      ? Math.round(
          ((summary.attendance.present + summary.attendance.late) / summary.attendance.total) * 1000
        ) / 10
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Insights"
        title="Staff report"
        description="Account directory and the last 30 days of staff attendance."
        back={{ href: '/dashboard/reports', label: 'Back to reports' }}
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Accounts
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            {summary.totalUsers}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Staff marks (30d)
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            {summary.attendance.total}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Present / late
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-brand-green-700">
            {summary.attendance.present} / {summary.attendance.late}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Attendance rate
          </p>
          <p className="font-display text-2xl font-semibold tracking-tight text-royal-700">
            {attendanceRate}%
          </p>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader title="Accounts by role" description="A user can hold more than one role." />
          {summary.byRole.length === 0 ? (
            <p className="text-sm text-slate-500">No accounts yet.</p>
          ) : (
            <ul className="space-y-2">
              {summary.byRole.map((entry) => (
                <li key={entry.role} className="flex items-center justify-between text-sm">
                  <span className="capitalize text-slate-700">{entry.role}</span>
                  <Badge tone="royal">{entry.count}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Accounts by status" />
          <ul className="space-y-2">
            {summary.byStatus.map((entry) => (
              <li key={entry.status} className="flex items-center justify-between text-sm">
                <span className="capitalize text-slate-700">{entry.status}</span>
                <Badge tone={statusTones[entry.status] ?? 'slate'}>{entry.count}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
