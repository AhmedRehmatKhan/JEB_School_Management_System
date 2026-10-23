import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ClipboardList, Plus } from 'lucide-react';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { listAssessments, listAssessmentSections } from '@/lib/data/learning';
import { getSchoolIdForUser, listSubjects } from '@/lib/data/reference';
import { ASSESSMENT_TYPES, type AssessmentType } from '@jeb/shared/constants';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { AssessmentsManager } from './assessments-manager';

export const metadata: Metadata = {
  title: 'Assessments',
};

export default async function AssessmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ sectionId?: string; subjectId?: string; type?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !(can(user, 'assessments.create') || can(user, 'results.read'))) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const type =
    params.type && (ASSESSMENT_TYPES as readonly string[]).includes(params.type)
      ? (params.type as AssessmentType)
      : undefined;

  const viewer = { userId: user.id, roles: user.roles };
  const schoolId = await getSchoolIdForUser(user.id);

  const [{ year, sections }, subjects, result] = await Promise.all([
    listAssessmentSections(viewer),
    listSubjects(schoolId),
    listAssessments(viewer, {
      sectionId: params.sectionId || undefined,
      subjectId: params.subjectId || undefined,
      type,
    }),
  ]);

  const released = result.rows.filter((row) => row.resultsReleasedAt).length;
  const withResults = result.rows.filter((row) => row.resultCount > 0).length;

  const summaryCards = [
    {
      label: 'Assessments',
      value: String(result.rows.length),
      hint: year ? `Academic year ${year.name}` : 'No active year',
    },
    {
      label: 'Marks entered',
      value: String(withResults),
      hint: 'At least one result recorded',
    },
    {
      label: 'Results released',
      value: String(released),
      hint: 'Visible to students',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="Assessments"
        description="Quizzes, exams, and assignments with marks entry and result release."
        actions={
          can(user, 'assessments.create') && sections.length > 0 ? (
            <Link href="/dashboard/assessments/new">
              <Button>
                <Plus className="h-4 w-4" aria-hidden />
                New assessment
              </Button>
            </Link>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        {summaryCards.map((card) => (
          <Card key={card.label} className="flex items-center gap-4 p-5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
              <ClipboardList className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                {card.label}
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-slate-900">
                {card.value}
              </p>
              <p className="text-xs text-slate-500">{card.hint}</p>
            </div>
          </Card>
        ))}
      </div>

      <AssessmentsManager
        rows={result.rows}
        sections={sections}
        subjects={subjects}
        filters={{
          sectionId: params.sectionId ?? '',
          subjectId: params.subjectId ?? '',
          type: params.type ?? '',
        }}
      />
    </div>
  );
}
