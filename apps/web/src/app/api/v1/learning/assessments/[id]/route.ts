import { assessmentUpdateSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { getAssessmentDetail, updateAssessment } from '@/lib/data/learning';

export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'results.read');
    const { id } = await params;

    const assessment = await getAssessmentDetail(id, {
      userId: caller.userId,
      roles: caller.roles,
    });

    return apiOk(assessment);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'assessments.create');
    const { id } = await params;
    const body = assessmentUpdateSchema.parse(await request.json());

    await updateAssessment(id, body, { userId: caller.userId, roles: caller.roles });

    await logAudit(caller, {
      action: 'assessment.updated',
      entityType: 'assessments',
      entityId: id,
      after: {
        title: body.title,
        total_marks: body.totalMarks,
        assessment_date: body.assessmentDate,
        is_published: body.isPublished,
      },
    });

    return apiOk({ id });
  } catch (error) {
    return handleApiError(error);
  }
}
