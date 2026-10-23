import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { getPayrollRunDetail } from '@/lib/data/payroll';
import { ApiError } from '@/lib/api/errors';
import { PageHeader } from '@/components/ui/page-header';
import { RunDetail } from './run-detail';

export const metadata: Metadata = {
  title: 'Payroll run',
};

export default async function PayrollRunPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'payroll.read')) {
    redirect('/dashboard/payroll');
  }

  const { id } = await params;

  let run;
  try {
    run = await getPayrollRunDetail(id, { userId: user.id, roles: user.roles });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Payroll run"
        title={`Payroll — ${new Date(run.periodYear, run.periodMonth - 1).toLocaleDateString(
          'en-PK',
          {
            month: 'long',
            year: 'numeric',
          }
        )}`}
        description={`${run.payslips.length} staff · generated from salary profiles at run creation.`}
        back={{ href: '/dashboard/payroll', label: 'Back to payroll' }}
      />

      <RunDetail
        run={run}
        canManage={can(user, 'payroll.manage')}
        canApprove={can(user, 'payroll.approve')}
      />
    </div>
  );
}
