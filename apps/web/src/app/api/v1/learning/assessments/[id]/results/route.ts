import { assessmentResultsSaveSchema } from '@jeb/shared/schemas';
import { requirePermission } from '@/lib/api/auth';
import { logAudit } from '@/lib/api/audit';
import { apiOk, handleApiError } from '@/lib/api/respond';
import { saveAssessmentResults } from '@/lib/data/learning';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requirePermission(request, 'assessments.grade');
    const { id } = await params;
    const body = assessmentResultsSaveSchema.parse(await request.json());

    const result = await saveAssessmentResults(id, body, {
      userId: caller.userId,
      roles: caller.roles,
    });

    await logAudit(caller, {
      action: 'assessment.results_saved',
      entityType: 'assessments',
      entityId: id,
      after: { saved: result.saved, cleared: result.cleared },
    });

    return apiOk(result);
  } catch (error) {
    return handleApiError(error);
  }
}
