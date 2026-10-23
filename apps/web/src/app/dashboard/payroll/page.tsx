import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { listPayrollRuns, listMyPayslips, listStaffSalaries } from '@/lib/data/payroll';
import { PageHeader } from '@/components/ui/page-header';
import { PayrollManager } from './payroll-manager';
import { MyPayslips } from './my-payslips';

export const metadata: Metadata = {
  title: 'Payroll',
};

export default async function PayrollPage() {
  const user = await getSessionUser();
  if (!user) return null;

  const viewer = { userId: user.id, roles: user.roles };

  if (isStaff(user) && can(user, 'payroll.read')) {
    const [salaries, runs] = await Promise.all([
      listStaffSalaries(viewer),
      listPayrollRuns(viewer),
    ]);
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Operations"
          title="Payroll"
          description="Staff salaries, monthly runs, and payslips."
        />
        <PayrollManager
          salaries={salaries}
          runs={runs}
          canManage={can(user, 'payroll.manage')}
          canApprove={can(user, 'payroll.approve')}
        />
      </div>
    );
  }

  if (user.roles.includes('teacher')) {
    const payslips = await listMyPayslips(viewer);
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Operations"
          title="My payslips"
          description="Your salary history from monthly payroll."
        />
        <MyPayslips payslips={payslips} />
      </div>
    );
  }

  redirect('/dashboard');
}
