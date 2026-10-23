import { assessmentCreateSchema } from '@jeb/shared/schemas';
import { ASSESSMENT_TYPES } from '@jeb/shared/constants';
import type { AssessmentType } from '@jeb/shared/constants';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { createAssessment, listAssessments } from '@/lib/data/learning';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const caller = await requirePermission(request, 'results.read');

    const url = new URL(request.url);
    const typeParam = url.searchParams.get('type') ?? undefined;
    const type =
      typeParam && (ASSESSMENT_TYPES as readonly string[]).includes(typeParam)
        ? (typeParam as AssessmentType)
        : undefined;

    const result = await listAssessments(
      { userId: caller.userId, roles: caller.roles },
      {
        sectionId: url.searchParams.get('sectionId') ?? undefined,
        subjectId: url.searchParams.get('subjectId') ?? undefined,
        type,
      }
    );

    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requirePermission(request, 'assessments.create');
    const body = assessmentCreateSchema.parse(await request.json());

    const assessment = await createAssessment(body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'assessment.created',
      entityType: 'assessments',
      entityId: assessment.id,
      after: {
        section_id: body.sectionId,
        subject_id: body.subjectId,
        title: body.title,
        type: body.type,
        total_marks: body.totalMarks,
        assessment_date: body.assessmentDate,
      },
    });

    return apiOk(assessment, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
