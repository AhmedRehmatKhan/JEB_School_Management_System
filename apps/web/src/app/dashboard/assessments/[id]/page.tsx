import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getSessionUser, can, isStaff } from '@/lib/auth/session';
import { getAssessmentDetail } from '@/lib/data/learning';
import { formatDate, formatDateTime } from '@jeb/shared/utils';
import { Badge, Card } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ASSESSMENT_TYPE_LABELS, assessmentStatusInfo } from '@/lib/learning-labels';
import { AssessmentDetailClient } from './assessment-detail';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const user = await getSessionUser();
  if (!user) return { title: 'Assessment' };

  try {
    const { id } = await params;
    const assessment = await getAssessmentDetail(id, { userId: user.id, roles: user.roles });
    return { title: assessment.title };
  } catch {
    return { title: 'Assessment' };
  }
}

export default async function AssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) return null;

  if (!isStaff(user) || !(can(user, 'assessments.create') || can(user, 'results.read'))) {
    redirect('/dashboard');
  }

  const { id } = await params;
  const viewer = { userId: user.id, roles: user.roles };

  let assessment;
  try {
    assessment = await getAssessmentDetail(id, viewer);
  } catch {
    notFound();
  }

  const status = assessmentStatusInfo(assessment);
  const entered = assessment.entries.filter((entry) => entry.marksObtained !== null);
  const average =
    entered.length > 0
      ? entered.reduce((sum, entry) => sum + (entry.marksObtained ?? 0), 0) / entered.length
      : null;

  const canEdit = can(user, 'assessments.create');
  const canGrade = can(user, 'assessments.grade');
  const canRelease = can(user, 'results.release');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Assessment"
        title={assessment.title}
        meta={
          <>
            <Badge tone={status.tone}>{status.label}</Badge>
            <Badge tone="slate">{ASSESSMENT_TYPE_LABELS[assessment.type]}</Badge>
          </>
        }
        description={`${assessment.subject.name} · ${assessment.section.className} — ${assessment.section.name} · ${formatDate(assessment.assessmentDate)}`}
        back={{ href: '/dashboard/assessments', label: 'Back to assessments' }}
      />

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Total marks
          </p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-900">
            {assessment.totalMarks}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Results entered
          </p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-slate-900">
            {entered.length} / {assessment.entries.length}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Average
          </p>
          <p className="mt-2 font-display text-2xl font-semibold tracking-tight text-royal-700">
            {average === null ? '—' : average.toFixed(1)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Results released
          </p>
          <p className="mt-2 font-display text-sm font-semibold tracking-tight text-slate-900">
            {assessment.resultsReleasedAt
              ? formatDateTime(assessment.resultsReleasedAt)
              : 'Not yet'}
          </p>
        </Card>
      </div>

      <AssessmentDetailClient
        assessment={assessment}
        canEdit={canEdit}
        canGrade={canGrade}
        canRelease={canRelease}
      />
    </div>
  );
}
