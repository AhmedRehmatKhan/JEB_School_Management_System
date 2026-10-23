import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { listFeeStructures } from '@/lib/data/fees';
import { getCurrentAcademicYear, getSchoolIdForUser, listClasses } from '@/lib/data/reference';
import { PageHeader } from '@/components/ui/page-header';
import { StructuresManager } from './structures-manager';

export const metadata: Metadata = {
  title: 'Fee setup',
};

export default async function FeeStructuresPage() {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'fees.read')) {
    redirect('/dashboard');
  }

  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = await getSchoolIdForUser(user.id);
  const year = await getCurrentAcademicYear(schoolId);

  const [structures, classes] = await Promise.all([
    listFeeStructures(viewer, { academicYearId: year?.id }),
    listClasses(schoolId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Fee setup"
        description={`Fee heads per class${year ? ` for ${year.name}` : ''}. These are reference amounts used when issuing invoices.`}
        back={{ href: '/dashboard/fees', label: 'Back to fees' }}
      />

      <StructuresManager
        structures={structures}
        classes={classes}
        yearId={year?.id ?? null}
        yearName={year?.name ?? null}
        canManage={can(user, 'fees.manage')}
      />
    </div>
  );
}
