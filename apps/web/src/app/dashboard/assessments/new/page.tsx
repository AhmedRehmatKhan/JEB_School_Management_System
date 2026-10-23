import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { listAssessmentSections } from '@/lib/data/learning';
import { getSchoolIdForUser, listSubjects } from '@/lib/data/reference';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { AssessmentCreateForm } from './assessment-create-form';

export const metadata: Metadata = {
  title: 'New assessment',
};

export default async function NewAssessmentPage() {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !can(user, 'assessments.create')) {
    redirect('/dashboard/assessments');
  }

  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = await getSchoolIdForUser(user.id);
  const [{ year, sections }, subjects] = await Promise.all([
    listAssessmentSections(viewer),
    listSubjects(schoolId),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="New assessment"
        description={
          year
            ? `Academic year ${year.name} · quizzes, exams, and assignments`
            : 'No active academic year.'
        }
        back={{ href: '/dashboard/assessments', label: 'Assessments' }}
      />

      {sections.length === 0 || subjects.length === 0 ? (
        <Card>
          <p className="text-sm text-slate-600">
            You need at least one assigned section and one subject before creating assessments.
          </p>
          <div className="mt-4">
            <Link href="/dashboard/assessments">
              <Button variant="secondary">Back to assessments</Button>
            </Link>
          </div>
        </Card>
      ) : (
        <AssessmentCreateForm
          sections={sections.map((section) => ({
            id: section.id,
            label: `${section.className} — ${section.name}`,
          }))}
          subjects={subjects}
        />
      )}
    </div>
  );
}
