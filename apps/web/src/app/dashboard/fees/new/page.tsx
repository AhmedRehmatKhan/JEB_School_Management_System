import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { getCurrentAcademicYear, getSchoolIdForUser } from '@/lib/data/reference';
import { getStudentOrThrow } from '@/lib/data/students';
import { PageHeader } from '@/components/ui/page-header';
import { InvoiceCreateForm } from './invoice-create-form';

export const metadata: Metadata = {
  title: 'New invoice',
};

export default async function NewInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ studentId?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'fees.manage')) {
    redirect('/dashboard/fees');
  }

  const params = await searchParams;
  const schoolId = await getSchoolIdForUser(user.id);
  const year = await getCurrentAcademicYear(schoolId);

  let student: { id: string; fullName: string; studentCode: string } | null = null;
  if (params.studentId) {
    try {
      const found = await getStudentOrThrow(params.studentId);
      if (found.schoolId === schoolId) {
        student = { id: found.id, fullName: found.fullName, studentCode: found.studentCode };
      }
    } catch {
      student = null;
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="New invoice"
        description={`Issue a fee invoice for a student${year ? ` in ${year.name}` : ''}.`}
        back={{ href: '/dashboard/fees', label: 'Back to fees' }}
      />

      <InvoiceCreateForm
        defaultStudent={student}
        academicYearId={year?.id ?? null}
        yearName={year?.name ?? null}
      />
    </div>
  );
}
